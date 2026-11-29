"""Exercise actual packaged CUT media functions using generated footage only."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

root = Path(os.getenv("CUT_TEST_ENGINE_ROOT", "modules/cut")).resolve()
for relative in ["run.py", "studio/app.py", "studio/media.py", "studio/tools.py", "studio/static/index.html"]:
    if not (root / relative).is_file():
        raise RuntimeError(f"Packaged Studio file missing: {relative}")
sys.path.insert(0, str(root))
from studio import media, tools

with tempfile.TemporaryDirectory(prefix="irrelevant-packaged-media-") as directory:
    base = Path(directory)
    source = base / "generated.mp4"
    subprocess.run([media.FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=12", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=16000", "-t", "2", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", str(source)], check=True, timeout=30)
    metadata = media.probe(source)
    assert metadata["audio"] and metadata["video"]
    output, scratch = base / "video", base / "scratch"
    output.mkdir()
    scratch.mkdir()
    cues = media.parse_srt("1\n00:00:00,000 --> 00:00:01,900\nClearly synthetic Studio release test.\n", metadata["duration"])
    settings = {"clips": [{"title": "Release fixture", "start": 0, "end": 1.9, "ratio": "1:1", "framing": "fit", "captions": True, "approval": "approved"}], "cues": cues, "style": {"color": "#FFFFFF", "size": 52, "position": "bottom"}}
    exports = media.render_batch(source, metadata, output, scratch, settings, lambda: False, lambda *_: None)
    rendered = output / exports[0]["video"]
    assert rendered.read_bytes()[4:8] == b"ftyp"
    assert media.probe(rendered)["duration"] > 1.5
    assert "Clearly synthetic" in (output / exports[0]["srt"]).read_text()
    with zipfile.ZipFile(output / "content-package.zip") as archive:
        assert sorted(archive.namelist()) == sorted([exports[0]["video"], exports[0]["srt"]])
    audio, audio_work = base / "audio", base / "audio-work"
    audio.mkdir()
    audio_work.mkdir()
    result = tools.process(source, audio, audio_work, {"tool": "audio", "start": 0, "end": None, "suffix": ".mp4", "speed": 1, "bass": 2, "reverb": 0, "fadeIn": 0, "fadeOut": 0}, lambda: False, lambda *_: None)
    audio_metadata = media.probe(audio / result[0]["name"])
    assert audio_metadata["audio"] and not audio_metadata["video"]
    assert audio_metadata["duration"] > 1.5
    print(json.dumps({"packaged_studio_files": True, "real_captioned_mp4": True, "srt_and_zip_exports": True, "audio_processing": True, "customer_media_or_provider_calls": False}))
