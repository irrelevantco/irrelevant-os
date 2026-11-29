"""Local media processing. All paths come from the studio's media store."""
import functools
import json
import math
import os
from pathlib import Path
import re
import subprocess
import time
from concurrent.futures import CancelledError
import wave
import zipfile

FFMPEG = os.getenv("CUT_FFMPEG", "ffmpeg")
FFPROBE = os.getenv("CUT_FFPROBE", "ffprobe")
INPUT = ["-protocol_whitelist", "file,pipe", "-format_whitelist",
         "mov,matroska,avi,mpegts,flv,ogg,mp3,wav,flac,aac"]
FORMATS = {"9:16": (720, 1280), "16:9": (1280, 720), "1:1": (960, 960)}
PROCESS_FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def run(args, cwd, cancelled, progress=None):
    log_path = cwd / "process.log"
    if cancelled():
        raise CancelledError()
    with log_path.open("wb") as log:
        process = subprocess.Popen(args, cwd=cwd, stdin=subprocess.DEVNULL, stdout=log,
                                   stderr=subprocess.STDOUT, creationflags=PROCESS_FLAGS)
        position = 0
        try:
            with log_path.open("rb") as reader:
                while process.poll() is None:
                    if cancelled():
                        raise CancelledError()
                    if progress:
                        reader.seek(position)
                        for line in reader:
                            match = re.match(rb"out_time_us=(\d+)\s*$", line)
                            if match:
                                progress(int(match[1]) / 1_000_000)
                        position = reader.tell()
                    time.sleep(0.2)
            if process.returncode:
                log.flush()
                raise RuntimeError(log_path.read_bytes()[-1800:].decode(errors="replace").strip())
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def probe(source):
    result = subprocess.run([FFPROBE, "-v", "error", *INPUT, "-show_format",
                             "-show_streams", "-of", "json", str(source)],
                            capture_output=True, check=True, timeout=25, creationflags=PROCESS_FLAGS)
    info = json.loads(result.stdout)
    duration = float(info["format"].get("duration", 0))
    if not math.isfinite(duration) or duration < 0.35:
        raise ValueError("The source is too short or has no readable duration.")
    audio = any(stream["codec_type"] == "audio" for stream in info["streams"])
    video = any(stream["codec_type"] == "video" and not stream.get("disposition", {}).get("attached_pic")
                for stream in info["streams"])
    if not audio and not video:
        raise ValueError("The source needs an audio or video stream.")
    return {"duration": duration, "audio": audio, "video": video}


def ffmpeg_input(source, video, start=None):
    args = [FFMPEG, "-hide_banner", "-nostdin", "-y", "-loglevel", "error",
            "-filter_threads", "2"]
    if not video:
        args += ["-f", "lavfi", "-i", "color=c=0x15141c:s=640x360:r=25"]
    if start is not None:
        args += ["-ss", str(start)]
    return args + INPUT + ["-i", str(source)]


def encode(video, speed="veryfast"):
    return ["-map", "0:V:0", "-map", f"{0 if video else 1}:a:0?",
            "-c:v", "libx264", "-preset", speed, "-threads", "2",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart",
            "-map_metadata", "-1"]


def make_proxy(source, target, metadata, scratch, cancelled):
    run(ffmpeg_input(source, metadata["video"]) + encode(metadata["video"], "ultrafast")
        + ["-vf", "scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
           "-t", str(metadata["duration"]), "-crf", "25", str(target)],
        scratch, cancelled)


@functools.lru_cache(maxsize=1)
def whisper_model():
    from faster_whisper import WhisperModel

    threads = int(os.getenv("CUT_CPU_THREADS", min(os.cpu_count() or 2, 4)))
    return WhisperModel(os.getenv("CUT_WHISPER_MODEL", "base"), device="cpu",
                        compute_type="int8", cpu_threads=threads)


def transcribe(source, work, duration, cancelled, report):
    backend = os.getenv("CUT_WHISPER_BACKEND", "faster-whisper")
    if backend not in {"whisper.cpp", "faster-whisper"}:
        raise RuntimeError("CUT_WHISPER_BACKEND must be faster-whisper or whisper.cpp.")
    wav = work / "speech.wav"
    run([FFMPEG, "-nostdin", "-y", "-loglevel", "error", *INPUT, "-i", str(source),
         "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav)], work, cancelled)
    if backend == "whisper.cpp":
        model = os.getenv("CUT_WHISPER_CPP_MODEL")
        if not model:
            raise RuntimeError("Set CUT_WHISPER_CPP_MODEL to an absolute GGML model path.")
        run([os.getenv("CUT_WHISPER_CPP", "whisper-cli"), "-m", str(Path(model).resolve()),
             "-f", str(wav), "-ojf", "-of", "words", "-l", "auto", "-ml", "90",
             "-sow", "-t", os.getenv("CUT_CPU_THREADS", "4")], work, cancelled)
        raw = json.loads((work / "words.json").read_text(encoding="utf-8"))
        cues = []
        for segment in raw["transcription"]:
            word_parts = []
            for token in segment.get("tokens", []):
                value = token["text"]
                if value.startswith("[_") or value.startswith("<|") or "offsets" not in token:
                    continue
                start = token["offsets"]["from"] / 1000
                end = token["offsets"]["to"] / 1000
                if not word_parts or value[:1].isspace():
                    word_parts.append({"start": start, "end": end, "text": value.strip()})
                else:
                    word_parts[-1]["text"] += value
                    word_parts[-1]["end"] = end
            cues.append({"start": segment["offsets"]["from"] / 1000,
                         "end": segment["offsets"]["to"] / 1000,
                         "text": segment["text"].strip(), "words": word_parts})
    else:
        try:
            model = whisper_model()
        except ImportError as exc:
            raise RuntimeError("Install requirements-whisper.txt or configure whisper.cpp.") from exc
        if cancelled():
            raise CancelledError()
        import numpy as np

        with wave.open(str(wav), "rb") as audio:
            pcm = np.frombuffer(audio.readframes(audio.getnframes()), dtype="<i2")
        samples = pcm.astype(np.float32)
        del pcm
        samples /= 32768.0
        segments, _ = model.transcribe(samples, word_timestamps=True, vad_filter=True)
        cues = []
        for segment in segments:
            if cancelled():
                raise CancelledError()
            cues.append({"start": round(segment.start, 3), "end": round(segment.end, 3),
                         "text": segment.text.strip(),
                         "words": [{"start": round(word.start, 3), "end": round(word.end, 3),
                                    "text": word.word.strip()} for word in segment.words or []]})
            report("Transcribing speech", min(99, int(100 * segment.end / duration)))
    return [cue for cue in cues if cue["text"] and 0 <= cue["start"] < cue["end"] <= duration + 0.1]


def words_in(text):
    return re.findall(r"[^\W_]+(?:['’][^\W_]+)?", text.lower())


def suggest(cues, duration, count):
    if not cues:
        return []
    ordered = sorted(cues, key=lambda cue: cue["start"])
    span = max(2.0, min(28.0, duration / count))
    candidates = []
    # Word-timed boundaries allow a long Whisper segment to supply multiple edits.
    timed = []
    for cue in ordered:
        tokens = [word for word in cue.get("words", []) if word["end"] > word["start"]]
        if tokens:
            timed.extend(tokens)
        else:
            timed.append({key: cue[key] for key in ("start", "end", "text")})
    timed.sort(key=lambda word: word["start"])
    indexes = {0}
    for index, word in enumerate(timed[1:], 1):
        previous = timed[index - 1]
        if previous["text"].endswith((".", "!", "?")) or word["start"] - previous["end"] >= 0.55:
            indexes.add(index)
    starts = sorted(indexes)
    cursor = 0
    for index, word in enumerate(timed):
        if word["start"] >= timed[cursor]["start"] + span:
            indexes.add(index)
            cursor = index
    for index in sorted(indexes):
        first = timed[index]
        window = []
        for next_index in range(index, len(timed)):
            word = timed[next_index]
            if window:
                gap = word["start"] - window[-1]["end"]
                spoken_length = window[-1]["end"] - first["start"]
                if (word["end"] - first["start"] > span * 1.25 or gap > 2.4
                        or (gap >= 0.75 and spoken_length >= min(3.0, span * 0.55))):
                    break
            window.append(word)
            if word["end"] - first["start"] >= span * 0.66 and word["text"].endswith((".", "!", "?")):
                break
        if not window:
            continue
        line = " ".join(word["text"] for word in window)
        terms = words_in(line)
        start = max(0, first["start"] - 0.18)
        end = min(duration, window[-1]["end"] + 0.22)
        length = end - start
        if length < 0.35 or len(terms) < 2:
            continue
        distinct = len(set(terms)) / len(terms)
        coverage = min(1, sum(word["end"] - word["start"] for word in window) / length)
        clean_start = index in starts
        clean_end = window[-1]["text"].endswith((".", "!", "?"))
        hook = bool(re.search(r"\b(how|why|imagine|first|secret|never|what|listen)\b", " ".join(terms[:6])))
        score = round(25 * min(length / span, 1) + 23 * coverage + 17 * distinct
                      + 15 * clean_start + 12 * clean_end + 8 * hook)
        label = " ".join(line.split()[:8]).strip(" .,!?:;")
        reason = ("Hook-like opening. " if hook else "") + (
            "Starts at a sentence or pause." if clean_start else "Continuous speech excerpt.")
        if clean_end:
            reason += " Ends on a complete sentence."
        candidates.append((score, start, end, label, reason))
    selected = []
    for candidate in sorted(candidates, key=lambda item: (-item[0], item[1])):
        _, start, end, _, _ = candidate
        if any(max(0, min(end, item[2]) - max(start, item[1]))
               > 0.2 * min(end - start, item[2] - item[1]) for item in selected):
            continue
        selected.append(candidate)
        if len(selected) == count:
            break
    return [{"title": label, "start": round(start, 3), "end": round(end, 3),
             "score": score, "reason": reason, "ratio": "9:16", "framing": "crop",
             "captions": True, "approval": "pending"}
            for score, start, end, label, reason in sorted(selected, key=lambda item: item[1])]


def slice_cues(cues, start, end):
    result = []
    for cue in cues:
        if cue["end"] <= start or cue["start"] >= end:
            continue
        words = [{"start": round(max(start, word["start"]) - start, 3),
                  "end": round(min(end, word["end"]) - start, 3), "text": word["text"]}
                 for word in cue.get("words", []) if word["end"] > start and word["start"] < end]
        text = cue["text"]
        if words and (cue["start"] < start or cue["end"] > end):
            text = " ".join(word["text"] for word in words)
        result.append({"start": round(max(start, cue["start"]) - start, 3),
                       "end": round(min(end, cue["end"]) - start, 3),
                       "text": text, "words": words})
    return result


def timestamp(value, separator="."):
    milliseconds = max(0, round(value * 1000))
    seconds, fraction = divmod(milliseconds, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{seconds:02}{separator}{fraction:03}"


def safe_caption(text):
    return text.replace("<", "‹").replace(">", "›").replace("\x00", "").replace("\r", "")


def subtitle(cues, kind, style=None, size=(720, 1280)):
    if kind in {"srt", "vtt"}:
        output = ["WEBVTT", ""] if kind == "vtt" else []
        sep = "." if kind == "vtt" else ","
        for index, cue in enumerate(cues, 1):
            output.extend((str(index), f"{timestamp(cue['start'], sep)} --> {timestamp(cue['end'], sep)}",
                           "\n".join(line for line in safe_caption(cue["text"]).splitlines() if line.strip()), ""))
        return "\n".join(output) + "\n"
    if kind == "json":
        return json.dumps(cues, ensure_ascii=False, indent=2)
    if kind == "txt":
        return "\n".join(cue["text"] for cue in cues) + "\n"
    width, height = size
    style = style or {"color": "#FFFFFF", "size": 52, "position": "bottom"}
    color = style["color"].lstrip("#")
    bgr = color[4:6] + color[2:4] + color[0:2]
    alignment = 8 if style["position"] == "top" else 2
    font_size = round(style["size"] * min(width / 720, height / 720))
    lines = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {width}", f"PlayResY: {height}",
             "WrapStyle: 0", "ScaledBorderAndShadow: yes", "", "[V4+ Styles]",
             "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
             f"Style: Studio,Arial,{font_size},&H00{bgr},&H00{bgr},&H10101010,&H80101010,-1,0,0,0,100,100,0,0,1,3,1,{alignment},36,36,{round(height * .095)},1",
             "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    for cue in cues:
        value = (cue["text"].replace("\\", "⧵").replace("{", "｛").replace("}", "｝")
                 .replace("\x00", "").replace("\r", "").replace("\n", r"\N"))
        lines.append(f"Dialogue: 0,{timestamp(cue['start'])[:-1]},{timestamp(cue['end'])[:-1]},Studio,,0,0,0,,{value}")
    return "\n".join(lines) + "\n"


def parse_srt(raw, duration):
    blocks = re.split(r"\n\s*\n", raw.replace("\r\n", "\n").replace("\r", "\n").strip())
    cues = []
    pattern = r"(\d{2,}:\d{2}:\d{2}[,.]\d{3})\s+-->\s+(\d{2,}:\d{2}:\d{2}[,.]\d{3})(?:\s.*)?"
    for block in blocks:
        lines = block.splitlines()
        if lines and lines[0].strip().isdigit():
            lines.pop(0)
        match = re.fullmatch(pattern, lines.pop(0).strip()) if lines else None
        if not match or not lines:
            raise ValueError("Invalid SRT cue. Each cue needs a timestamp range and text.")
        times = []
        for value in match.groups():
            hours, minutes, seconds = value.replace(",", ".").split(":")
            times.append(int(hours) * 3600 + int(minutes) * 60 + float(seconds))
        start, end = times
        if start >= end or end > duration + 0.1:
            raise ValueError("An SRT cue has an invalid time range for this source.")
        cues.append({"start": start, "end": end, "text": "\n".join(lines), "words": []})
    return sorted(cues, key=lambda cue: cue["start"])


def render_batch(source, metadata, output, scratch, settings, cancelled, report):
    clips = settings["clips"]
    exports = []
    for index, clip in enumerate(clips):
        if cancelled():
            raise CancelledError()
        prefix = f"{index + 1:02}-" + (re.sub("[^a-z0-9]+", "-", clip["title"].lower()).strip("-")[:52] or "clip")
        duration = clip["end"] - clip["start"]
        width, height = FORMATS[clip["ratio"]]
        if clip["framing"] == "crop":
            frame = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}"
        else:
            frame = (f"scale={width}:{height}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                     f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2")
        frame += ",setsar=1"
        cues = slice_cues(settings["cues"], clip["start"], clip["end"])
        if clip["captions"] and cues:
            (scratch / "captions.ass").write_text(subtitle(cues, "ass", settings["style"], (width, height)), encoding="utf-8")
            frame += ",ass=captions.ass"
        files = [prefix + ".mp4", prefix + ".srt"]
        stage = f"Rendering clip {index + 1} of {len(clips)}"
        report(stage, int(100 * index / len(clips)))
        run(ffmpeg_input(source, metadata["video"], clip["start"]) + encode(metadata["video"])
            + ["-t", f"{duration:.3f}", "-vf", frame, "-crf", "21", "-progress", "pipe:1",
               "-nostats", str(output / files[0])], scratch, cancelled,
            lambda seconds: report(stage, min(99, int(100 * (index + min(seconds / duration, 1)) / len(clips)))))
        (output / files[1]).write_text(subtitle(cues, "srt"), encoding="utf-8")
        exports.append({"title": clip["title"], "video": files[0], "srt": files[1]})
    report("Packaging exports", None)
    with zipfile.ZipFile(output / "content-package.zip", "w", allowZip64=True) as archive:
        for export in exports:
            if cancelled():
                raise CancelledError()
            for kind in ("video", "srt"):
                archive.write(output / export[kind], export[kind])
    return exports
