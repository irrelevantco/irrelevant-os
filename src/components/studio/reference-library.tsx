"use client";
import { useActionState, useState } from "react";
import {
  importStudioReference,
  selectStudioReference,
} from "@/app/studio-reference-actions";
import {
  parseCreativeLibrary,
  type CreativeReference,
} from "@/lib/studio/references";
import { Field, Feedback, Submit } from "@/components/forms";
import { Select } from "@/components/ui/input";
export function ReferenceLibrary({
  references,
  selected,
}: {
  references: {
    id: string;
    name: string;
    kind: string;
    source_filename: string;
    sha256: string;
    ratio: string | null;
  }[];
  selected: string | null;
}) {
  const [raw, setRaw] = useState("");
  const [filename, setFilename] = useState("");
  const [preview, setPreview] = useState<CreativeReference[] | null>(null);
  const [error, setError] = useState("");
  const [state, action] = useActionState(importStudioReference, {});
  const [selection, selectAction] = useActionState(selectStudioReference, {});
  return (
    <details id="creative-references" className="workspace-disclosure mt-6">
      <summary>Creative reference library · CUT / Ronin</summary>
      <div className="disclosure-body space-y-5">
        <p className="text-sm text-muted-foreground">
          Import your profile, taste bundle, DNA, telemetry or creative notes
          JSON. References stay private to this company. Shortcuts and
          installers do not contain your original source videos.
        </p>
        <form action={action} className="space-y-4">
          <Field label="Creative reference JSON (up to 256 KB)">
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                setError("");
                setRaw("");
                setPreview(null);
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 262144)
                    throw Error("Choose a file smaller than 256 KB.");
                  const text = await f.text();
                  const p = parseCreativeLibrary(text);
                  setRaw(text);
                  setFilename(f.name);
                  setPreview(p);
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Could not read this reference.",
                  );
                }
              }}
            />
          </Field>
          <input type="hidden" name="document" value={raw} />
          <input type="hidden" name="filename" value={filename} />
          {preview && (
            <div className="rounded-2xl border border-border p-4">
              <h3 className="font-semibold">
                {preview.length === 1
                  ? preview[0].name
                  : `${preview.length} creative references`}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {preview[0].summary}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {filename} · review before importing
              </p>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Submit disabled={!preview}>Import reviewed reference</Submit>
          <Feedback state={state} />
        </form>
        <form action={selectAction} className="space-y-3">
          <Field label="New clip aspect-ratio profile">
            <Select name="reference" defaultValue={selected ?? ""}>
              <option value="">Default · vertical 9:16</option>
              {references
                .filter((r) => r.ratio)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.ratio}
                  </option>
                ))}
            </Select>
          </Field>
          <Submit>Use this profile</Submit>
          <Feedback state={selection} />
        </form>
        <ul className="space-y-3">
          {references.map((r) => (
            <li key={r.id} className="rounded-xl border border-border p-3">
              <p className="text-sm font-medium">{r.name}</p>
              <p className="mt-1 break-all text-xs text-muted-foreground">
                {r.source_filename} · {r.kind} · SHA-256 {r.sha256.slice(0, 12)}
                …
              </p>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-6 text-muted-foreground">
          Reference measurements and creative claims are imported, not
          independently verified. No file paths are followed, external assets
          downloaded or model weights trained. Font binaries require their own
          redistribution licence; personal/demo fonts are not bundled. Caption
          fonts, automatic reference-matching edits and the unavailable Ronin
          executable are not imported by this library.
        </p>
      </div>
    </details>
  );
}
