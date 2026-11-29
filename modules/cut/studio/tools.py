"""Standalone local editing tools for the CUT job worker."""
from array import array
import csv
import json
import math
import statistics
import sys

from . import media

LABELS = {
    "quality": "Quality Boost", "slow": "Smooth Slow-Mo", "blur": "Motion Blur",
    "audio": "Audio Studio", "beats": "Beat Marker", "ae": "AE File Converter",
}
IMAGE_FORMATS = {".png": "png_pipe", ".jpg": "jpeg_pipe", ".jpeg": "jpeg_pipe"}


def convert_ae(source, target, version, suffix):
    if source.stat().st_size > 128 * 1024**2:
        raise ValueError("After Effects files must be under 128 MiB.")
    data = bytearray(source.read_bytes())
    end = int.from_bytes(data[4:8], "big") + 8
    form, marker_position, marker_size = (b"Egg!", 0, 2) if suffix == ".aep" else (b"FaFX", 4, 4)
    if data[:4] != b"RIFX" or data[8:12] != form or not 12 <= end <= len(data):
        raise ValueError(f"Expected a supported binary After Effects file ({suffix}).")
    cursor = 12
    while cursor + 8 <= end:
        size = int.from_bytes(data[cursor + 4:cursor + 8], "big")
        start = cursor + 8
        if start + size > end:
            break
        if data[cursor:cursor + 4] == b"head" and size >= 8:
            # The AEP Downgrader and FFX Converter format notes describe these markers.
            offset = start + marker_position
            marker_end = offset + marker_size
            major = int.from_bytes(data[offset:marker_end], "big") - 0x5b + 20
            if not 23 <= version < major <= 33:
                raise ValueError("Choose a supported target older than the detected file version.")
            data[offset:marker_end] = (version - 20 + 0x5b).to_bytes(marker_size, "big")
            target.write_bytes(data)
            return
        cursor = start + size + (size % 2)
    raise ValueError("No supported After Effects version header was found.")


def beat_exports(pcm, output, settings):
    # Compare short-window RMS to its recent baseline and pick separated onset peaks.
    block = 160  # 10 ms at 16 kHz
    levels = []
    with pcm.open("rb") as audio:
        while raw := audio.read(block * 2):
            samples = array("h", raw)
            if sys.byteorder == "big":
                samples.byteswap()
            levels.append(math.log1p(math.sqrt(sum(x * x for x in samples) / len(samples))))
    peaks = [max(0, level - statistics.mean(levels[max(0, i - 8):i]))
             if i else 0 for i, level in enumerate(levels)]
    floor = max(0.2, max(peaks, default=0) * (0.65 - 0.005 * settings["sensitivity"]))
    frames = []
    last = -25
    fps = settings["fps"]
    for i, peak in enumerate(peaks):
        if i - last >= 24 and peak >= floor and peak == max(peaks[max(0, i-3):i+4]):
            second = settings["start"] + i / 100 + settings["offset"] / 1000
            if second >= 0:
                frame = round(second * fps)
                if not frames or frame > frames[-1]:
                    frames.append(frame)
            last = i
    with (output / "beat-markers.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["Beat", "Frame", "Seconds"])
        writer.writerows((i, frame, f"{frame / fps:.6f}") for i, frame in enumerate(frames, 1))
    (output / "beat-markers.jsx").write_text(
        "(function () {\n"
        "  var comp = app.project.activeItem;\n"
        '  if (!(comp instanceof CompItem)) { alert("Open a composition first."); return; }\n'
        '  app.beginUndoGroup("CUT Beat Markers");\n'
        f"  var frames = {json.dumps(frames)}, fps = {fps};\n"
        "  try { for (var i = 0; i < frames.length; i++) {\n"
        "    var t = frames[i] / fps;\n"
        '    if (t < comp.duration) comp.markerProperty.setValueAtTime(t, new MarkerValue("Beat " + (i + 1)));\n'
        "  } } finally { app.endUndoGroup(); }\n"
        "}());\n", encoding="utf-8")
    return [("beat-markers.csv", "Marker CSV"), ("beat-markers.jsx", "After Effects script")]


def process(source, output, work, settings, cancelled, report):
    kind = settings["tool"]
    label = LABELS[kind]
    report(label, None)
    if kind == "ae":
        suffix = settings["suffix"]
        name = f"converted-ae{settings['version']}{suffix}"
        convert_ae(source, output / name, settings["version"], suffix)
        return [{"name": name, "title": "Download converted copy"}]

    start, end = settings["start"], settings["end"]
    image_format = IMAGE_FORMATS.get(settings["suffix"]) if kind == "quality" else None
    metadata = None if image_format else media.probe(source)
    if metadata:
        duration = min(end if end is not None else metadata["duration"], metadata["duration"]) - start
        if duration < .05:
            raise ValueError("Choose a range within the source duration.")
    else:
        duration = 1

    args = [media.FFMPEG, "-hide_banner", "-nostdin", "-y", "-loglevel", "error",
            "-filter_threads", "2", "-progress", "pipe:1"]
    if image_format:
        args += ["-protocol_whitelist", "file,pipe", "-f", image_format]
    else:
        args += ["-ss", str(start), *media.INPUT]
    args += ["-i", str(source)]
    output_duration = duration
    if kind in {"audio", "beats"}:
        if not metadata["audio"]:
            raise ValueError("Choose a source with an audio stream.")
        args += ["-map", "0:a:0"]
        if kind == "beats":
            if duration > 3600:
                raise ValueError("Choose an audio range of one hour or less.")
            name = "analysis.pcm"
            args += ["-ac", "1", "-ar", "16000", "-f", "s16le", "-t", str(duration)]
        else:
            speed = settings["speed"]
            output_duration = duration / speed
            filters = [f"atrim=duration={duration}", "aresample=48000", f"asetrate={round(48000 * speed)}", "aresample=48000",
                       f"bass=g={settings['bass']}:f=110"]
            if settings["reverb"]:
                wet = settings["reverb"] / 100
                filters.append(f"aecho=0.85:0.9:55|110:{wet * .45}|{wet * .25}")
            for direction, value in [("in", settings["fadeIn"]), ("out", settings["fadeOut"])]:
                fade = min(value, output_duration)
                if fade:
                    position = 0 if direction == "in" else output_duration - fade
                    filters.append(f"afade=t={direction}:st={position}:d={fade}")
            args += ["-af", ",".join(filters), "-t", str(output_duration), "-c:a", "pcm_s16le"]
            name = "edit-audio.wav"
    else:
        if metadata and not metadata["video"]:
            raise ValueError("Choose a source with a video stream.")
        name = "enhanced.png" if image_format else {"quality": "enhanced.mp4", "slow": "slow-motion.mp4",
                                                     "blur": "motion-blur.mp4"}[kind]
        if kind == "quality":
            size = settings["size"]
            sharp = {"clean": .5, "crisp": 1.1, "vivid": .65, "natural": .25}[settings["look"]]
            saturation = 1.23 if settings["look"] == "vivid" else 1
            vf = (f"hqdn3d=1.5:1.5:3:3,scale={size}:{size}:force_original_aspect_ratio=decrease:"
                  f"force_divisible_by=2:flags=lanczos,setsar=1,unsharp=5:5:{sharp},eq=saturation={saturation}")
        elif kind == "slow":
            factor = settings["factor"]
            output_duration *= factor
            # Pad by one frame interval so interpolation can flush the trailing source frames.
            vf = f"trim=duration={duration},setpts={factor}*PTS,tpad=stop_mode=clone:stop_duration=0.2,minterpolate=fps=60:mi_mode=mci"
            if metadata["audio"] and factor > 1:
                tempo = ",".join(["atempo=0.5"] * {2: 1, 4: 2, 8: 3}[factor])
                args += ["-af", f"atrim=duration={duration},{tempo},apad"]
        else:
            frames, weights = {"low": (2, "1 3"), "medium": (3, "1 2 4"),
                               "high": (5, "1 2 3 4 6")}[settings["blur"]]
            vf = f"tmix=frames={frames}:weights='{weights}'"
        args += ["-vf", vf]
        if image_format:
            args += ["-frames:v", "1", "-threads", "1"]
        else:
            args += media.encode(True) + ["-t", str(output_duration), "-crf", "18"]

    target = (work if kind == "beats" else output) / name
    media.run(args + [str(target)], work, cancelled,
              lambda elapsed: report(label, min(99, int(elapsed / output_duration * 100))))
    if kind == "beats":
        return [{"name": file, "title": title} for file, title in beat_exports(target, output, settings)]
    return [{"name": name, "title": label}]
