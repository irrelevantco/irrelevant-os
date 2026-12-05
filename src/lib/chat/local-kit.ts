import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { LOCAL_SETUP_FILES } from "./local-assets";
export async function localGuidance() {
  try {
    return await readFile(
      path.join(process.cwd(), "models/local-agent/guidance.txt"),
      "utf8",
    );
  } catch {
    throw Error(
      "Local agent guidance is missing. Update the application before using this profile.",
    );
  }
}
export async function localSetupKit() {
  const entries = await Promise.all(
    LOCAL_SETUP_FILES.map(
      async (name) =>
        [
          name,
          strToU8(
            await readFile(
              path.join(process.cwd(), "models/local-agent", name),
              "utf8",
            ),
          ),
        ] as const,
    ),
  );
  return zipSync(Object.fromEntries(entries), { level: 6 });
}
