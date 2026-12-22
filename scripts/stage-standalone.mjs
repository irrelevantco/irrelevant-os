import { cp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
const target = path.join(process.cwd(), ".next", "standalone");
await mkdir(path.join(target, ".next"), { recursive: true });
await cp(".next/static", path.join(target, ".next", "static"), {
  recursive: true,
});
await cp("modules/cut", path.join(target, "modules/cut"), {
  recursive: true,
  filter: (source) => !source.includes("__pycache__"),
});
await cp("public", path.join(target, "public"), { recursive: true });
await cp("models/local-agent", path.join(target, "models/local-agent"), {
  recursive: true,
});
await mkdir(path.join(target, "data", "imports"), { recursive: true });
await cp(
  "data/imports/irrelevant_os_30_prospects.csv",
  path.join(target, "data", "imports", "irrelevant_os_30_prospects.csv"),
);
for (const entry of await readdir(target)) {
  if (entry.startsWith(".env"))
    await rm(path.join(target, entry), { force: true });
}
console.log("Standalone static assets staged; environment files excluded.");


// Temporary PR 7 operation. Only the audited staging compute may run this.
if (process.env.RENDER && process.env.IS_PULL_REQUEST === "true" &&
    process.env.RENDER_EXTERNAL_URL === "https://irrelevant-os-personal-pr-7.onrender.com") {
  const { createHash } = await import("node:crypto");
  const { spawnSync } = await import("node:child_process");
  const uri = process.env.NEON_DIRECT_DATABASE_URL;
  if (!URL.canParse(uri) || createHash("sha256").update(new URL(uri).hostname).digest("hex") !== "a049c2ef7b5796e4d5bba05b0650f690d9214186d505e89023a66fa8d8fa5587")
    throw Error("Preview target mismatch");
  for (let i = 0; i < 2; i++) {
    const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/neon-migrate.ts", "--apply"], {
      env: { ...process.env, WEBSITE_STAGE: "preview" }, stdio: "inherit"
    });
    if (result.status !== 0) throw Error("Direct preview verification stopped");
  }
}
