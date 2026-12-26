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

// Serve the existing website on the isolated PR origin. No credentials go into static files.
const portal = "https://irrelevant-os-personal-pr-7.onrender.com";
if (
  process.env.RENDER &&
  process.env.IS_PULL_REQUEST === "true" &&
  process.env.RENDER_EXTERNAL_URL === portal
) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["website/build.mjs"], {
    env: {
      PORTAL_ORIGIN: portal,
      PREVIEW_COMMIT: process.env.RENDER_GIT_COMMIT,
    },
    stdio: "inherit",
  });
  await cp("website/dist", path.join(target, "public", "spotlight"), {
    recursive: true,
  });
}
