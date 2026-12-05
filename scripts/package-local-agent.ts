import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { strToU8, zipSync, unzipSync } from "fflate";
import { LOCAL_SETUP_FILES } from "../src/lib/chat/local-assets";
const entries = await Promise.all(
  LOCAL_SETUP_FILES.map(
    async (name) =>
      [
        name,
        strToU8(await readFile(`models/local-agent/${name}`, "utf8")),
      ] as const,
  ),
);
const archive = zipSync(Object.fromEntries(entries), { level: 6 });
const decoded = unzipSync(archive);
for (const [name, data] of entries) {
  if (!Buffer.from(decoded[name]).equals(Buffer.from(data)))
    throw Error(`Local setup archive verification failed: ${name}`);
}
const filename = "iR-Agent-local-setup.zip";
await mkdir("work/desktop-release", { recursive: true });
await writeFile(`work/desktop-release/${filename}`, archive);
await writeFile(
  `work/desktop-release/${filename}.sha256`,
  `${createHash("sha256").update(archive).digest("hex")}  ${filename}\n`,
);
console.log(
  `Verified ${filename}: ${entries.length} public configuration files; no weights or workspace records.`,
);
