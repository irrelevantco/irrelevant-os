"use client";
import { useActionState } from "react";
import { configureWorkspace, saveCreatorProfile } from "@/app/creator-actions";
import { Field, Submit, Feedback } from "@/components/forms";
import { Input, Select, Textarea } from "@/components/ui/input";
import {
  CREATOR_FIELDS,
  WORKSPACE_KINDS,
  type WorkspaceKind,
} from "@/lib/creator/fields";
import type { CreatorProfile } from "@/lib/creator/contracts";
export function WorkspaceExperienceForm({
  kind,
  revision,
}: {
  kind: WorkspaceKind;
  revision: number;
}) {
  const [state, action] = useActionState(configureWorkspace, {});
  return (
    <form key={revision} action={action} className="space-y-4">
      <input type="hidden" name="revision" value={revision} />
      <Field label="Workspace experience">
        <Select name="kind" defaultValue={kind}>
          {WORKSPACE_KINDS.map((k) => (
            <option key={k} value={k}>
              {k[0].toUpperCase() + k.slice(1)}
            </option>
          ))}
        </Select>
      </Field>
      <label className="flex gap-3 text-sm">
        <input
          type="checkbox"
          name="confirmed"
          required
          className="accent-primary"
        />
        I understand this changes the workspace experience and preserves
        existing data and permissions.
      </label>
      <Feedback state={state} />
      <Submit>Save workspace experience</Submit>
    </form>
  );
}
export function CreatorProfileForm({
  document: d,
  revision,
}: {
  document: CreatorProfile;
  revision: number;
}) {
  const [state, action] = useActionState(saveCreatorProfile, {});
  return (
    <form key={revision} action={action} className="space-y-6">
      <input type="hidden" name="revision" value={revision} />
      <section className="grid gap-5 sm:grid-cols-2">
        {CREATOR_FIELDS.map((f) => (
          <div key={f.key} className={f.rows > 1 ? "sm:col-span-2" : ""}>
            <Field
              label={f.label}
              hint={
                f.key === "region"
                  ? "City or general region only; omit residential addresses."
                  : f.key === "experience"
                    ? "Record only accurate, authorized credits. No verification badge is awarded."
                    : undefined
              }
            >
              {f.rows > 1 ? (
                <Textarea
                  name={f.key}
                  defaultValue={d[f.key]}
                  maxLength={f.limit}
                  rows={f.rows}
                />
              ) : (
                <Input
                  name={f.key}
                  defaultValue={d[f.key]}
                  maxLength={f.limit}
                  required={f.key === "display_name"}
                  minLength={f.key === "display_name" ? 2 : undefined}
                />
              )}
            </Field>
          </div>
        ))}
      </section>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Availability">
          <Select name="availability" defaultValue={d.availability}>
            {["unspecified", "available", "limited", "unavailable"].map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Remote or in-person work">
          <Select name="work_mode" defaultValue={d.work_mode}>
            {["unspecified", "remote", "in_person", "hybrid"].map((x) => (
              <option key={x} value={x}>
                {x.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Monthly income goal (USD)"
          hint="A personal goal, not earned revenue or a guaranteed outcome."
        >
          <Input
            name="monthly_income_goal"
            inputMode="decimal"
            placeholder="Unknown"
            defaultValue={
              d.monthly_income_goal_cents === null
                ? ""
                : String(d.monthly_income_goal_cents / 100)
            }
          />
        </Field>
        <Field label="Hours available each week">
          <Input
            name="weekly_hours"
            type="number"
            min={0}
            max={168}
            step="0.5"
            defaultValue={d.weekly_hours ?? ""}
          />
        </Field>
        <Field label="Milestone target date">
          <Input
            type="date"
            name="milestone_due_on"
            defaultValue={d.milestone_due_on}
          />
        </Field>
        <Field label="Milestone progress (self-reported)">
          <Select name="milestone_status" defaultValue={d.milestone_status}>
            {["planned", "in_progress", "completed"].map((x) => (
              <option key={x} value={x}>
                {x.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Professional website">
        <Input
          type="url"
          name="website"
          defaultValue={d.website ?? ""}
          maxLength={2048}
        />
      </Field>
      <Field
        label="Authorized portfolio and social links"
        hint="One HTTP/HTTPS link per line, up to ten. Links are stored as references; no content is fetched or published."
      >
        <Textarea
          name="portfolio_links"
          defaultValue={d.portfolio_links.join("\n")}
          maxLength={21000}
          rows={4}
        />
      </Field>
      <p className="text-sm text-muted-foreground">
        This draft and its goals are visible only to this workspace’s owners.
        Public profiles, verification and marketplace access are not enabled.
      </p>
      <Feedback state={state} />
      <Submit>Save private creator profile</Submit>
    </form>
  );
}
