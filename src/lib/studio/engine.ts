import "server-only";
import { z } from "zod";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
type Engine = {
  scope: string;
  process: ChildProcess;
  url: string;
  token: string;
  inflight: number;
};
type Registry = { engine?: Engine; lock: Promise<unknown> };
const globalRegistry = globalThis as typeof globalThis & {
  irStudioRegistry?: Registry;
};
const registry = (globalRegistry.irStudioRegistry ??= {
  lock: Promise.resolve(),
});
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Existing CUT runtime can be reused; never search user libraries/media or execute browser-supplied paths.
async function installedRuntime() {
  const result = {
    python:
      process.env.IR_STUDIO_PYTHON ??
      (process.platform === "win32" ? "python" : "python3"),
    ffmpeg: process.env.CUT_FFMPEG ?? "ffmpeg",
    ffprobe: process.env.CUT_FFPROBE ?? "ffprobe",
    model:
      process.env.IR_STUDIO_MODEL ?? process.env.CUT_WHISPER_MODEL ?? "base",
  };
  if (process.platform !== "win32") return result;
  const root = path.join(process.env.LOCALAPPDATA ?? "", "iRRELEVANT CUT");
  const manifest = await readFile(path.join(root, "os-runtime.json"), "utf8")
    .then((text) =>
      z
        .record(z.string(), z.unknown())
        .parse(JSON.parse(text.replace(/^\uFEFF/, ""))),
    )
    .catch(() => ({}) as Record<string, unknown>);
  let visited = 0;
  async function scan(dir: string, depth: number): Promise<void> {
    if (depth > 7 || ++visited > 220) return;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries)
      if (entry.isFile()) {
        const file = path.join(dir, entry.name);
        if (
          entry.name.toLowerCase() === "python.exe" &&
          !process.env.IR_STUDIO_PYTHON
        )
          result.python = file;
        if (
          entry.name.toLowerCase() === "ffmpeg.exe" &&
          !process.env.CUT_FFMPEG
        )
          result.ffmpeg = file;
        if (
          entry.name.toLowerCase() === "ffprobe.exe" &&
          !process.env.CUT_FFPROBE
        )
          result.ffprobe = file;
        if (
          entry.name === "model.bin" &&
          !process.env.IR_STUDIO_MODEL &&
          !process.env.CUT_WHISPER_MODEL
        )
          result.model = dir;
      }
    for (const entry of entries)
      if (
        entry.isDirectory() &&
        !/^(library|media|projects|site-packages)$/i.test(entry.name)
      )
        await scan(path.join(dir, entry.name), depth + 1);
  }
  await scan(root, 0);
  for (const key of ["python", "ffmpeg", "ffprobe", "model"] as const) {
    const override = manifest[key];
    const explicit =
      key === "python"
        ? process.env.IR_STUDIO_PYTHON
        : key === "model"
          ? (process.env.IR_STUDIO_MODEL ?? process.env.CUT_WHISPER_MODEL)
          : process.env[key === "ffmpeg" ? "CUT_FFMPEG" : "CUT_FFPROBE"];
    if (!explicit && typeof override === "string" && path.isAbsolute(override))
      result[key] = override;
  }
  return result;
}
async function start(scope: string): Promise<Engine> {
  const base =
    process.env.IR_STUDIO_DATA_DIR ??
    path.join(os.homedir(), ".irrelevant-os", "studio");
  const data = path.join(base, scope);
  await mkdir(data, { recursive: true });
  const portFile = path.join(
    data,
    `worker-${randomBytes(8).toString("hex")}.port`,
  );
  const token = randomBytes(32).toString("hex");
  const runtime = await installedRuntime();
  const child = spawn(
    runtime.python,
    [path.join(process.cwd(), "modules/cut/run.py"), portFile],
    {
      cwd: process.cwd(),
      windowsHide: true,
      stdio: ["pipe", "ignore", "pipe"],
      env: {
        ...Object.fromEntries(
          [
            "PATH",
            "HOME",
            "USERPROFILE",
            "LOCALAPPDATA",
            "APPDATA",
            "SystemRoot",
            "SYSTEMROOT",
            "WINDIR",
            "TEMP",
            "TMP",
            "LANG",
            "LD_LIBRARY_PATH",
            "CUT_WHISPER_BACKEND",
            "CUT_WHISPER_CPP",
            "CUT_WHISPER_CPP_MODEL",
            "CUT_CPU_THREADS",
          ].flatMap((key) =>
            process.env[key] === undefined ? [] : [[key, process.env[key]]],
          ),
        ),
        NODE_ENV: process.env.NODE_ENV,
        PYTHONUTF8: "1",
        CUT_INTEGRATION_TOKEN: token,
        CUT_DATA_DIR: data,
        CUT_DESKTOP: "1",
        HF_HUB_OFFLINE: "1",
        CUT_WHISPER_MODEL: runtime.model,
        CUT_FFMPEG: runtime.ffmpeg,
        CUT_FFPROBE: runtime.ffprobe,
      },
    },
  );
  // Consume bounded diagnostics without exposing file paths or runtime secrets to the browser.
  child.stderr?.on("data", () => {});
  let failed = false;
  child.on("error", () => {
    failed = true;
  });
  child.on("exit", () => {
    failed = true;
  });
  for (let i = 0; i < 100; i++) {
    if (failed) break;
    const port = Number(await readFile(portFile, "ascii").catch(() => ""));
    if (Number.isInteger(port) && port > 0 && port < 65536) {
      const url = `http://127.0.0.1:${port}`;
      const ready = await fetch(`${url}/api/session`, {
        headers: { "x-cut-session": token },
        signal: AbortSignal.timeout(500),
      }).catch(() => null);
      if (ready?.ok) {
        await rm(portFile, { force: true });
        return { scope, process: child, url, token, inflight: 0 };
      }
    }
    await pause(100);
  }
  child.stdin?.end();
  child.kill();
  await rm(portFile, { force: true });
  throw Error(
    "Studio runtime unavailable. Complete the local Studio setup and reopen this screen.",
  );
}
export async function acquireEngine(backend: string, org: string) {
  const scope = createHash("sha256").update(`${backend}|${org}`).digest("hex");
  const task = registry.lock.then(async () => {
    let current = registry.engine;
    if (
      current &&
      (current.process.exitCode !== null || current.process.killed)
    )
      current = registry.engine = undefined;
    if (current?.scope !== scope) {
      if (current) {
        if (current.inflight)
          throw Error(
            "A local Studio request is active. Finish it before changing workspaces.",
          );
        const r = await fetch(`${current.url}/api/jobs`, {
          headers: { "x-cut-session": current.token },
          signal: AbortSignal.timeout(1500),
        }).catch(() => null);
        if (!r?.ok)
          throw Error(
            "Close and reopen the desktop app before changing Studio workspaces.",
          );
        const jobs = (await r.json()) as { status: string }[];
        if (jobs.some((j) => ["queued", "running"].includes(j.status)))
          throw Error(
            "Finish or cancel local render jobs before changing Studio workspaces.",
          );
        current.process.stdin?.end();
        await Promise.race([
          new Promise<void>((r) => current!.process.once("exit", () => r())),
          pause(2000),
        ]);
        if (current.process.exitCode === null) {
          current.process.kill();
          throw Error("Studio is shutting down. Try again in a moment.");
        }
        registry.engine = undefined;
      }
      current = await start(scope);
      registry.engine = current;
    }
    current!.inflight++;
    let released = false;
    return {
      engine: current!,
      release: () => {
        if (!released) {
          current!.inflight--;
          released = true;
        }
      },
    };
  });
  registry.lock = task.catch(() => {});
  return task;
}
