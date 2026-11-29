"""Single-device studio API and durable processing queue."""
from contextlib import asynccontextmanager
from concurrent.futures import CancelledError, ThreadPoolExecutor
from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
import re
import secrets
import shutil
import sqlite3
import subprocess
import tempfile
from threading import Event, Lock
from typing import Literal
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import media, tools

ROOT = Path(os.getenv("CUT_DATA_DIR", ".cut-data")).resolve()
STATIC = Path(__file__).parent / "static"
MAX_UPLOAD = int(os.getenv("CUT_MAX_UPLOAD_BYTES", str(4 * 1024**3)))
MUTEX = Lock()
AUTH = os.environ["CUT_INTEGRATION_TOKEN"]
if len(AUTH) < 32:
    raise RuntimeError("A private integration token is required")
LOG = logging.getLogger("uvicorn.error")
POOL = None
STOP = Event()
KINDS = {"srt": "application/x-subrip", "vtt": "text/vtt", "ass": "text/plain",
         "txt": "text/plain", "json": "application/json"}
ACTIVE = {"queued", "running"}


def new_id():
    return uuid4().hex


def now():
    return datetime.now(timezone.utc).isoformat()


def connection():
    return sqlite3.connect(ROOT / "studio.sqlite")


def record(db, table, identifier):
    row = db.execute(f"SELECT document FROM {table} WHERE id = ?", (identifier,)).fetchone()
    if row is None:
        raise HTTPException(404, "This item does not exist.")
    return json.loads(row[0])


def save(db, table, value):
    db.execute(f"INSERT OR REPLACE INTO {table} VALUES (?, ?)",
               (value["id"], json.dumps(value, ensure_ascii=False)))


def records(db, table):
    values = [json.loads(row[0]) for row in db.execute(f"SELECT document FROM {table}")]
    return sorted(values, key=lambda value: value["created"], reverse=True)


def project_summary(project):
    return {key: value for key, value in project.items() if key not in {"clips", "cues"}} | {
        "clipCount": len(project["clips"]), "cueCount": len(project["cues"])
    }


def public_job(job):
    return {key: value for key, value in job.items() if key != "settings"}


def update_job(identifier, **changes):
    with MUTEX, connection() as db:
        job = record(db, "jobs", identifier)
        if job["status"] == "cancelled":
            raise CancelledError()
        if all(job.get(key) == value for key, value in changes.items()):
            return
        job.update(changes, updated=now())
        save(db, "jobs", job)


def process_job(identifier):
    def cancelled():
        if STOP.is_set():
            return True
        with connection() as db:
            return record(db, "jobs", identifier)["status"] == "cancelled"

    def report(stage, progress):
        update_job(identifier, stage=stage, progress=progress)

    with connection() as db:
        job = record(db, "jobs", identifier)
        project = record(db, "projects", job["project"]) if job["type"] != "tool" else None
    folder = ROOT / job["project"]
    source = folder / "source.media"
    staging = folder / (identifier + ".partial")
    try:
        update_job(identifier, status="running", stage="Reading source", progress=None)
        staging.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="process-", dir=folder) as temporary:
            work = Path(temporary)
            if job["type"] == "analyze":
                metadata = media.probe(source)
                if not project["proxy"]:
                    report("Creating preview proxy", None)
                    media.make_proxy(source, work / "proxy.mp4", metadata, work, cancelled)
                    (work / "proxy.mp4").replace(folder / "proxy.mp4")
                with MUTEX, connection() as db:
                    current = record(db, "projects", project["id"])
                    current.update(metadata=metadata, proxy=True, updated=now())
                    save(db, "projects", current)
                if project["transcribed"]:
                    cues = project["cues"]
                elif metadata["audio"]:
                    report("Loading local Whisper model", None)
                    cues = media.transcribe(source, work, metadata["duration"], cancelled, report)
                else:
                    cues = []
                report("Finding distinct edit ranges", None)
                clips = [clip | {"id": new_id()} for clip in media.suggest(
                    cues, metadata["duration"], job["settings"]["count"])]
                explanation = None
                if len(clips) < job["settings"]["count"]:
                    explanation = f"Found {len(clips)} distinct speech ranges of {job['settings']['count']} requested."
                    if not cues:
                        explanation = "No speech detected. You can add a range manually or import captions."
                if cancelled():
                    raise CancelledError()
                with MUTEX, connection() as db:
                    current_job = record(db, "jobs", identifier)
                    if current_job["status"] == "cancelled":
                        raise CancelledError()
                    current = record(db, "projects", project["id"])
                    current.update(cues=cues, clips=clips, transcribed=True, updated=now())
                    save(db, "projects", current)
                    current_job.update(status="complete", stage="Clips ready", progress=100,
                                       note=explanation, updated=now())
                    save(db, "jobs", current_job)
            else:
                if job["type"] == "tool":
                    source = folder / (job["settings"]["source"] + ".media")
                    exports = tools.process(source, staging, work, job["settings"], cancelled, report)
                else:
                    exports = media.render_batch(source, job["settings"]["metadata"], staging,
                                                 work, job["settings"], cancelled, report)
                with MUTEX, connection() as db:
                    current_job = record(db, "jobs", identifier)
                    if STOP.is_set() or current_job["status"] == "cancelled":
                        raise CancelledError()
                    staging.replace(folder / identifier)
                    current_job.update(status="complete", stage="Exports ready", progress=100,
                                       exports=exports, updated=now())
                    save(db, "jobs", current_job)
    except CancelledError:
        if STOP.is_set():
            try:
                update_job(identifier, status="failed", stage="Interrupted. Retry this job.", progress=None)
            except CancelledError:
                pass
    except Exception as exc:
        LOG.exception("Studio %s job failed", job["type"])
        if isinstance(exc, subprocess.CalledProcessError):
            reason = "FFprobe could not read this media file."
        elif isinstance(exc, FileNotFoundError):
            reason = f"Required executable or file unavailable ({exc.filename})."
        else:
            reason = str(exc)[:1800] or type(exc).__name__
        try:
            update_job(identifier, status="failed", stage="Processing failed", error=reason, progress=None)
        except CancelledError:
            pass
    finally:
        shutil.rmtree(staging, ignore_errors=True)


def enqueue(db, project, kind, settings):
    job = {"id": new_id(), "project": project["id"], "type": kind, "settings": settings,
           "status": "queued", "stage": "Waiting for local worker", "progress": None,
           "created": now(), "updated": now(), "exports": []}
    save(db, "jobs", job)
    return job


@asynccontextmanager
async def lifespan(_app):
    global POOL
    ROOT.mkdir(parents=True, exist_ok=True)
    with connection() as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, document TEXT NOT NULL)")
        db.execute("CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, document TEXT NOT NULL)")
        waiting = []
        for job in reversed(records(db, "jobs")):
            if job["status"] == "running":
                shutil.rmtree(ROOT / job["project"] / (job["id"] + ".partial"), ignore_errors=True)
                if job["type"] in {"render", "tool"}:
                    shutil.rmtree(ROOT / job["project"] / job["id"], ignore_errors=True)
                job.update(status="failed", stage="Interrupted. Retry this job.", updated=now(), progress=None)
                save(db, "jobs", job)
            elif job["status"] == "queued":
                waiting.append(job["id"])
    STOP.clear()
    POOL = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cut-media")
    for identifier in waiting:
        POOL.submit(process_job, identifier)
    yield
    STOP.set()
    POOL.shutdown(wait=True, cancel_futures=True)


app = FastAPI(title="iRRELEVANT CUT", version="0.3.0-integrated", lifespan=lifespan,
              docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.middleware("http")
async def require_local_session(request: Request, call_next):
    host = request.url.hostname or ""
    allowed = {"127.0.0.1", "localhost", "::1"}
    allowed.update(item.strip() for item in os.getenv("CUT_ALLOWED_HOSTS", "").split(",") if item.strip())
    if host not in allowed:
        return JSONResponse({"detail": "Unknown studio host."}, 400)
    if request.headers.get("sec-fetch-site") == "cross-site":
        return JSONResponse({"detail": "Cross-site requests are disabled."}, 403)
    origin = request.headers.get("origin")
    if origin and urlsplit(origin).netloc != request.url.netloc:
        return JSONResponse({"detail": "The request is outside this studio."}, 403)
    credential = request.headers.get("x-cut-session", "")
    if not secrets.compare_digest(credential.encode(), AUTH.encode()):
        return JSONResponse({"detail": "Private Studio authorization required."}, 401)
    if request.method not in {"GET", "HEAD"} and request.headers.get("x-cut-request") != "studio":
        return JSONResponse({"detail": "A studio request header is required."}, 403)
    length = request.headers.get("content-length", "")
    if length.isdecimal() and int(length) > MAX_UPLOAD + 65536:
        return JSONResponse({"detail": "The upload exceeds this studio's file limit."}, 413)
    result = await call_next(request)
    result.headers["X-Content-Type-Options"] = "nosniff"
    result.headers["Referrer-Policy"] = "same-origin"
    result.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api/") and "/media/" not in request.url.path:
        result.headers["Cache-Control"] = "no-store"
    return result


class ProjectFields(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    client: str = Field("", max_length=100)
    artist: str = Field("", max_length=100)
    campaign: str = Field("", max_length=100)
    contentType: str = Field("Video", max_length=55)


class ClipFields(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    start: float = Field(ge=0, allow_inf_nan=False)
    end: float = Field(gt=0, allow_inf_nan=False)
    ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    framing: Literal["crop", "fit"] = "crop"
    captions: bool = True
    approval: Literal["pending", "approved", "rejected"] = "pending"


class CaptionStyle(BaseModel):
    color: str = Field("#FFFFFF", pattern=r"^#[a-fA-F0-9]{6}$")
    size: int = Field(52, ge=28, le=84)
    position: Literal["top", "bottom"] = "bottom"


class CueText(BaseModel):
    text: str = Field(min_length=1, max_length=1200)


class AnalyzeRequest(BaseModel):
    count: int = Field(5, ge=1, le=50)


class RenderRequest(BaseModel):
    clips: list[str] = Field(min_length=1, max_length=100)


def guard_analysis(db, identifier):
    if any(job["project"] == identifier and job["type"] == "analyze" and job["status"] in ACTIVE
           for job in records(db, "jobs")):
        raise HTTPException(409, "Wait for Smart Cut to finish before making this change.")


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})


@app.get("/api/session")
def open_session(request: Request):
    response = JSONResponse({"engine": os.getenv("CUT_WHISPER_BACKEND", "faster-whisper"),
                             "desktop": os.getenv("CUT_DESKTOP") == "1"})
    return response


@app.get("/api/projects")
def projects():
    with connection() as db:
        return [project_summary(project) for project in records(db, "projects")]


@app.post("/api/projects", status_code=201)
def create_project(fields: ProjectFields):
    project = fields.model_dump() | {"id": new_id(), "created": now(), "updated": now(),
                                    "source": None, "metadata": None, "proxy": False,
                                    "transcribed": False, "clips": [], "cues": [],
                                    "style": CaptionStyle().model_dump()}
    if not fields.name.strip():
        raise HTTPException(422, "Enter a project name.")
    with MUTEX, connection() as db:
        save(db, "projects", project)
    return project


@app.get("/api/projects/{identifier}")
def get_project(identifier: str):
    with connection() as db:
        return record(db, "projects", identifier)


@app.post("/api/projects/{identifier}/source", status_code=202)
def upload(identifier: str, file: UploadFile = File(...), count: int = Form(5, ge=1, le=50)):
    with connection() as db:
        project = record(db, "projects", identifier)
    if project["source"]:
        raise HTTPException(409, "This project already has a source. Create a new project for another source.")
    folder = ROOT / identifier
    folder.mkdir(exist_ok=True)
    pending = folder / (new_id() + ".upload")
    total = 0
    try:
        with pending.open("xb") as output:
            for chunk in iter(lambda: file.file.read(1024 * 1024), b""):
                total += len(chunk)
                if total > MAX_UPLOAD:
                    raise HTTPException(413, "Source exceeds the studio's file limit.")
                output.write(chunk)
        if not total:
            raise HTTPException(422, "The uploaded file is empty.")
        try:
            metadata = media.probe(pending)
        except (ValueError, KeyError, subprocess.SubprocessError) as exc:
            raise HTTPException(422, "FFprobe could not read the uploaded audio or video.") from exc
        with MUTEX, connection() as db:
            project = record(db, "projects", identifier)
            if project["source"]:
                raise HTTPException(409, "Another source has already been imported.")
            pending.replace(folder / "source.media")
            project.update(source=Path((file.filename or "Source").replace("\\", "/")).name[:255],
                           metadata=metadata, updated=now())
            save(db, "projects", project)
            job = enqueue(db, project, "analyze", {"count": count})
    finally:
        pending.unlink(missing_ok=True)
    POOL.submit(process_job, job["id"])
    return public_job(job)


@app.post("/api/projects/{identifier}/analyze", status_code=202)
def analyze(identifier: str, fields: AnalyzeRequest):
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        if not project["source"]:
            raise HTTPException(409, "Import a source first.")
        guard_analysis(db, identifier)
        job = enqueue(db, project, "analyze", fields.model_dump())
    POOL.submit(process_job, job["id"])
    return public_job(job)


@app.get("/api/projects/{identifier}/media/proxy.mp4")
def proxy(identifier: str):
    with connection() as db:
        project = record(db, "projects", identifier)
    if not project["proxy"]:
        raise HTTPException(404, "The proxy is still being prepared.")
    return FileResponse(ROOT / identifier / "proxy.mp4", media_type="video/mp4")


def write_clip(identifier, fields, clip_id=None):
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        guard_analysis(db, identifier)
        duration = (project["metadata"] or {}).get("duration", 0)
        if fields.end > duration + 0.001 or fields.end - fields.start < 0.35 or not fields.title.strip():
            raise HTTPException(422, "Enter a title and a range of at least 0.35 seconds within the source.")
        values = fields.model_dump() | {"end": min(fields.end, duration)}
        if clip_id:
            clip = next((item for item in project["clips"] if item["id"] == clip_id), None)
            if clip is None:
                raise HTTPException(404, "Clip no longer exists.")
            clip.update(values)
        else:
            clip = values | {"id": new_id(), "score": None, "reason": "Manually selected range."}
            project["clips"].append(clip)
        project["updated"] = now()
        save(db, "projects", project)
    return clip


@app.post("/api/projects/{identifier}/clips", status_code=201)
def add_clip(identifier: str, fields: ClipFields):
    return write_clip(identifier, fields)


@app.put("/api/projects/{identifier}/clips/{clip_id}")
def edit_clip(identifier: str, clip_id: str, fields: ClipFields):
    return write_clip(identifier, fields, clip_id)


@app.put("/api/projects/{identifier}/cues/{index}")
def edit_cue(identifier: str, index: int, fields: CueText):
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        guard_analysis(db, identifier)
        if not 0 <= index < len(project["cues"]):
            raise HTTPException(404, "Caption no longer exists.")
        if not fields.text.strip():
            raise HTTPException(422, "Enter caption text.")
        cue = project["cues"][index]
        if cue["text"] != fields.text.strip():
            cue.update(text=fields.text.strip(), words=[])
            project["updated"] = now()
            save(db, "projects", project)
    return cue


@app.post("/api/projects/{identifier}/captions")
def import_captions(identifier: str, file: UploadFile = File(...)):
    raw = file.file.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise HTTPException(413, "SRT files are limited to 2 MB.")
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        guard_analysis(db, identifier)
        if not project["metadata"]:
            raise HTTPException(409, "Import media before adding captions.")
        try:
            cues = media.parse_srt(raw.decode("utf-8-sig"), project["metadata"]["duration"])
        except (UnicodeError, ValueError) as exc:
            raise HTTPException(422, "Use a valid UTF-8 SRT file. " + str(exc)) from exc
        project.update(cues=cues, transcribed=True, updated=now())
        save(db, "projects", project)
    return {"count": len(cues)}


@app.put("/api/projects/{identifier}/style")
def change_style(identifier: str, fields: CaptionStyle):
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        project.update(style=fields.model_dump(), updated=now())
        save(db, "projects", project)
    return project["style"]


@app.get("/api/projects/{identifier}/captions/{kind}")
def captions(identifier: str, kind: str, track: bool = False):
    if kind not in KINDS:
        raise HTTPException(404, "Unknown caption format.")
    with connection() as db:
        project = record(db, "projects", identifier)
    headers = {} if track else {"Content-Disposition": f'attachment; filename="captions.{kind}"'}
    return Response(media.subtitle(project["cues"], kind, project["style"]),
                    media_type=KINDS[kind], headers=headers)


@app.post("/api/projects/{identifier}/render", status_code=202)
def render(identifier: str, fields: RenderRequest):
    with MUTEX, connection() as db:
        project = record(db, "projects", identifier)
        guard_analysis(db, identifier)
        clip_ids = set(fields.clips)
        clips = [clip for clip in project["clips"] if clip["id"] in clip_ids]
        if len(clip_ids) != len(clips) or any(clip["approval"] == "rejected" for clip in clips):
            raise HTTPException(422, "Select existing clips that have not been rejected.")
        job = enqueue(db, project, "render", {key: project[key] for key in ("metadata", "cues", "style")}
                      | {"clips": clips})
    POOL.submit(process_job, job["id"])
    return public_job(job)


class ToolSettings(BaseModel):
    tool: Literal["quality", "slow", "blur", "audio", "beats", "ae"]
    start: float = Field(0, ge=0, le=86400)
    end: float | None = Field(None, gt=0, le=86400)
    size: Literal[720, 1080, 1440, 2160, 3840] = 2160
    look: Literal["clean", "crisp", "vivid", "natural"] = "clean"
    factor: Literal[1, 2, 4, 8] = 2
    blur: Literal["low", "medium", "high"] = "medium"
    speed: float = Field(1, ge=.5, le=2)
    bass: float = Field(0, ge=0, le=15)
    reverb: float = Field(0, ge=0, le=100)
    fadeIn: float = Field(0, ge=0, le=20)
    fadeOut: float = Field(0, ge=0, le=20)
    sensitivity: float = Field(60, ge=1, le=100)
    fps: float = Field(30, ge=1, le=120)
    offset: float = Field(0, ge=-2000, le=2000)
    version: Literal[23, 24, 25] = 24


@app.post("/api/tools", status_code=202)
def queue_tool(settings: str = Form(...), file: UploadFile = File(...)):
    try:
        values = ToolSettings.model_validate_json(settings).model_dump()
    except ValueError as exc:
        raise HTTPException(422, "Check the tool settings and try again.") from exc
    if values["end"] is not None and values["end"] <= values["start"]:
        raise HTTPException(422, "The end must be after the start.")
    suffix = Path(file.filename or "").suffix.lower()
    if values["tool"] == "ae" and suffix not in {".aep", ".ffx"}:
        raise HTTPException(422, "Choose an .aep project or .ffx preset.")
    folder = ROOT / "tools"
    folder.mkdir(exist_ok=True)
    source_id = new_id()
    source = folder / (source_id + ".media")
    limit = min(MAX_UPLOAD, 128 * 1024**2) if values["tool"] == "ae" else MAX_UPLOAD
    try:
        total = 0
        with source.open("xb") as target:
            for chunk in iter(lambda: file.file.read(1024 * 1024), b""):
                total += len(chunk)
                if total > limit:
                    raise HTTPException(413, "Source exceeds the tool's file limit.")
                target.write(chunk)
        if not total:
            raise HTTPException(422, "The file is empty.")
        with MUTEX, connection() as db:
            job = enqueue(db, {"id": "tools"}, "tool",
                          values | {"source": source_id, "suffix": suffix})
    except Exception:
        source.unlink(missing_ok=True)
        raise
    POOL.submit(process_job, job["id"])
    return public_job(job)


@app.get("/api/jobs")
def jobs(project: str | None = None):
    with connection() as db:
        return [public_job(job) for job in records(db, "jobs") if not project or job["project"] == project]


@app.get("/api/jobs/{identifier}")
def get_job(identifier: str):
    with connection() as db:
        return public_job(record(db, "jobs", identifier))


@app.post("/api/jobs/{identifier}/cancel")
def cancel_job(identifier: str):
    with MUTEX, connection() as db:
        job = record(db, "jobs", identifier)
        if job["status"] not in ACTIVE:
            raise HTTPException(409, "This job is no longer active.")
        job.update(status="cancelled", stage="Cancelled", updated=now(), progress=None)
        save(db, "jobs", job)
    return public_job(job)


@app.post("/api/jobs/{identifier}/retry", status_code=202)
def retry_job(identifier: str):
    with MUTEX, connection() as db:
        previous = record(db, "jobs", identifier)
        if previous["status"] not in {"failed", "cancelled"}:
            raise HTTPException(409, "Only failed or cancelled jobs can be retried.")
        project = ({"id": "tools"} if previous["type"] == "tool"
                   else record(db, "projects", previous["project"]))
        if previous["type"] == "analyze":
            guard_analysis(db, project["id"])
        job = enqueue(db, project, previous["type"], previous["settings"])
    POOL.submit(process_job, job["id"])
    return public_job(job)


@app.get("/api/jobs/{identifier}/files/{name}")
def export(identifier: str, name: str, download: bool = True):
    with connection() as db:
        job = record(db, "jobs", identifier)
    allowed = {"content-package.zip"}
    if job["type"] == "tool":
        allowed = {item["name"] for item in job["exports"]}
    else:
        for item in job["exports"]:
            allowed.update((item["video"], item["srt"]))
    if job["status"] != "complete" or job["type"] not in {"render", "tool"} or name not in allowed:
        raise HTTPException(404, "Export unavailable.")
    return FileResponse(ROOT / job["project"] / identifier / name,
                        filename=name if download else None)
