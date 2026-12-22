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
    env: { PORTAL_ORIGIN: portal },
    stdio: "inherit",
  });
  await cp("website/dist", path.join(target, "public", "spotlight"), {
    recursive: true,
  });

  // Temporary, isolated PR 7 founder preflight. Never print setting values.
  const required = [
    "WEBSITE_NOTIFY_TO",
    "WEBSITE_MAIL_FROM",
    "RESEND_API_KEY",
    "PORTAL_INVITE_EMAIL",
    "PORTAL_COMPANY",
    "PORTAL_PLAN",
  ];
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.warn("Founder configuration missing", missing.join(", "));
  } else if (
    process.env.PORTAL_PLAN !== "operator" ||
    process.env.PORTAL_COMPANY.trim().toLowerCase().replace(/\.$/, "") !==
      "irrelevant co" ||
    process.env.PORTAL_CAPTURE_ID
  ) {
    console.warn("Founder approval details need review");
  } else {
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/provision-portal.ts", "--invite"],
      {
        stdio: "inherit",
      },
    );
  }
}
