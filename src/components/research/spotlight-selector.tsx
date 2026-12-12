"use client";
import { useState } from "react";
import { Field } from "@/components/forms";
import { Input, Select } from "@/components/ui/input";
import {
  SPOTLIGHT_TEMPLATES,
  renderSpotlightTemplate,
} from "@/lib/outreach/spotlight-templates";
export type VerifiedSpotlightDetail = {
  id: string;
  observation: string;
  source_url: string;
};
export function SpotlightSelector({
  details,
  onInsert,
  businessName,
}: {
  details: VerifiedSpotlightDetail[];
  businessName?: string;
  onInsert: (target: "email" | "call", body: string) => void;
}) {
  const [id, setId] = useState("");
  const [personalizing, setPersonalizing] = useState(false);
  const [pointId, setPointId] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [subject, setSubject] = useState<string>();
  const template = SPOTLIGHT_TEMPLATES.find((t) => t.id === id);
  const detail = details.find((p) => p.id === pointId);
  return (
    <fieldset
      className="space-y-3 rounded-lg border border-border p-4"
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          e.target instanceof HTMLInputElement &&
          !e.nativeEvent.isComposing &&
          e.keyCode !== 229
        )
          e.preventDefault();
      }}
    >
      <legend className="px-2 text-sm font-semibold">
        Start with a Spotlight template
      </legend>
      <Field label="Use a template">
        <Select
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setPersonalizing(Boolean(e.target.value));
            setPointId("");
            setValues({});
            setError("");
            setNotice("");
            setSubject(undefined);
          }}
        >
          <option value="">Choose a template</option>
          {SPOTLIGHT_TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </Field>
      <p className="text-xs leading-5 text-muted-foreground">
        Optional. Copy into this draft, edit and save. Sending needs separate
        approval.
      </p>
      {template && (
        <details
          className="workspace-disclosure"
          open={personalizing}
          onToggle={(e) => setPersonalizing(e.currentTarget.open)}
        >
          <summary>Personalize template</summary>
          <div className="disclosure-body space-y-4">
            {businessName &&
              template.placeholders.includes("business_name") && (
                <button
                  type="button"
                  className="min-h-11 text-xs text-primary underline"
                  onClick={() =>
                    setValues((old) => ({
                      ...old,
                      business_name: businessName,
                    }))
                  }
                >
                  Use saved business name
                </button>
              )}
            {template.requiresVerifiedDetail && (
              <Field label="Verified observation for this template">
                <Select
                  value={pointId}
                  onChange={(e) => {
                    setPointId(e.target.value);
                    setError("");
                  }}
                >
                  <option value="">Choose recorded verified evidence</option>
                  {details.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.observation}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {template.requiresVerifiedDetail && !details.length && (
              <p className="text-xs text-primary">
                No verified, source-backed observation is recorded. Complete the
                Growth Review first; imported hypotheses cannot be used here.
              </p>
            )}
            {detail && (
              <p className="break-all text-xs text-muted-foreground">
                Recorded source: {detail.source_url}
              </p>
            )}
            {template.placeholders
              .filter((k) => k !== "verified_detail")
              .map((key) => (
                <Field key={key} label={`Template ${key.replaceAll("_", " ")}`}>
                  <Input
                    value={values[key] ?? ""}
                    maxLength={3000}
                    placeholder={`{{${key}}}`}
                    onChange={(e) =>
                      setValues((old) => ({ ...old, [key]: e.target.value }))
                    }
                  />
                </Field>
              ))}
            <button
              type="button"
              className="min-h-11 rounded-md border border-primary/35 px-4 py-2 text-sm text-primary"
              onClick={() => {
                setError("");
                setNotice("");
                try {
                  const rendered = renderSpotlightTemplate(template, {
                    ...values,
                    verified_detail: detail?.observation,
                  });
                  const target =
                    template.channel === "email" ? "email" : "call";
                  onInsert(target, rendered.body);
                  setSubject(rendered.subject);
                  setPersonalizing(false);
                  setNotice(
                    `Copied into the ${target === "email" ? "email draft" : "call script"}. Edit it below, then save separately. Approval has not been granted.`,
                  );
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Template could not be copied.",
                  );
                }
              }}
            >
              Copy into{" "}
              {template.channel === "email" ? "email draft" : "call script"}
            </button>
          </div>
        </details>
      )}
      {subject && (
        <p className="break-words text-xs leading-6 text-muted-foreground">
          Subject reference: {subject}. This does not change the existing
          delivery subject.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-primary">
          {notice}
        </p>
      )}
    </fieldset>
  );
}
