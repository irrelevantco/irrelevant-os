"use client";
import { useActionState } from "react";
import {
  createBusinessAudit,
  saveBusinessAudit,
  approveBusinessAudit,
  saveBusinessPainPoint,
} from "@/app/business-audit-actions";
import { Field, Submit } from "@/components/forms";
import { Input, Select, Textarea } from "@/components/ui/input";
import type { ActionState } from "@/lib/domain";
import {
  AUDIT_CATEGORIES,
  PAIN_THEMES,
  type AuditDocument,
  type PainDocument,
} from "@/lib/business-audits/contracts";
export function ActionFeedback({ state }: { state: ActionState }) {
  return (
    <div aria-live="polite">
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-red-400/30 p-3 text-sm text-red-300"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
          className="rounded-lg border border-primary/30 p-3 text-sm text-primary"
        >
          {state.success}
        </p>
      )}
    </div>
  );
}
function Options({
  name,
  label,
  options,
  value,
}: {
  name: string;
  label: string;
  options: readonly string[];
  value: string;
}) {
  return (
    <Field label={label}>
      <Select name={name} defaultValue={value}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option.replaceAll("_", " ")}
          </option>
        ))}
      </Select>
    </Field>
  );
}
function Text({
  name,
  label,
  value = "",
  long = false,
  hint,
}: {
  name: string;
  label: string;
  value?: string;
  long?: boolean;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {long ? (
        <Textarea name={name} defaultValue={value} maxLength={3000} />
      ) : (
        <Input name={name} defaultValue={value} maxLength={500} />
      )}
    </Field>
  );
}
function Money({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value: number | null;
}) {
  return (
    <Field label={label}>
      <Input
        name={name}
        inputMode="decimal"
        defaultValue={value === null ? "" : (value / 100).toString()}
        placeholder="Unknown"
      />
    </Field>
  );
}
export function CreateAudit({ leadId }: { leadId: string }) {
  const [state, action] = useActionState(createBusinessAudit, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lead_id" value={leadId} />
      <p className="text-sm text-muted-foreground">
        Start a five-category assessment. Existing research stays separate. All
        findings begin unverified.
      </p>
      <ActionFeedback state={state} />
      <Submit>Create business audit</Submit>
    </form>
  );
}
export function AuditEditor({
  id,
  revision,
  document: d,
}: {
  id: string;
  revision: number;
  document: AuditDocument;
}) {
  const [state, action] = useActionState(saveBusinessAudit, {});
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <Text
        name="summary"
        label="Client-facing executive summary"
        value={d.summary}
        long
      />
      <Field
        label="Private owner-interview notes"
        hint="Internal only. These notes are excluded from the client report."
      >
        <Textarea
          name="interview_notes"
          defaultValue={d.interview_notes}
          maxLength={6000}
        />
      </Field>
      {AUDIT_CATEGORIES.map((category, i) => {
        const s = d.sections.find((p) => p.category === category)!;
        const n = (field: string) => `section_${i}_${field}`;
        return (
          <details
            key={category}
            open={i === 0}
            className="rounded-xl border border-border bg-card p-5"
          >
            <summary className="cursor-pointer text-base font-semibold">
              {category}
              <span className="ml-3 text-xs font-normal text-muted-foreground">
                {s.verification.replaceAll("_", " ")}
              </span>
            </summary>
            <div className="mt-5 space-y-5">
              <Text
                name={n("observation")}
                label={`${category} observation`}
                value={s.observation}
                long
                hint="Record an observed or business-reported fact. Keep hypotheses unverified."
              />
              <Text
                name={n("recommendation")}
                label={`${category} recommendation`}
                value={s.recommendation}
                long
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Options
                  name={n("source_type")}
                  label={`${category} evidence type`}
                  value={s.source_type}
                  options={["public_source", "owner_interview"]}
                />
                <Field label={`${category} source URL`}>
                  <Input
                    name={n("source_url")}
                    type="url"
                    defaultValue={s.source_url ?? ""}
                    maxLength={2048}
                  />
                </Field>
              </div>
              <Text
                name={n("evidence_note")}
                label={`${category} evidence citation`}
                value={s.evidence_note}
                long
                hint="For interviews, cite what the owner reported and when. This citation appears in the client report."
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <Options
                  name={n("verification")}
                  label={`${category} verification`}
                  value={s.verification}
                  options={["unverified", "verified", "rejected"]}
                />
                <Options
                  name={n("confidence")}
                  label={`${category} confidence`}
                  value={s.confidence}
                  options={["unknown", "low", "medium", "high"]}
                />
                <Field label={`${category} research date`}>
                  <Input
                    type="date"
                    name={n("researched_on")}
                    defaultValue={s.researched_on}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label={`${category} health rating`}
                  hint="Operator assessment: 0 urgent, 4 healthy; blank is not assessed."
                >
                  <Select name={n("rating")} defaultValue={s.rating ?? ""}>
                    <option value="">Not assessed</option>
                    {[0, 1, 2, 3, 4].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Options
                  name={n("priority")}
                  label={`${category} priority`}
                  value={s.priority}
                  options={["high", "medium", "low"]}
                />
                <Options
                  name={n("difficulty")}
                  label={`${category} implementation difficulty`}
                  value={s.difficulty}
                  options={["simple", "moderate", "complex"]}
                />
              </div>
              <Text
                name={n("service")}
                label={`${category} recommended service`}
                value={s.service}
              />
              <Options
                name={n("impact_kind")}
                label={`${category} economic impact type`}
                value={s.impact_kind}
                options={[
                  "not_estimated",
                  "potential_revenue",
                  "potential_savings",
                ]}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Money
                  name={n("impact_low")}
                  label={`${category} monthly impact low (USD)`}
                  value={s.impact_low_cents}
                />
                <Money
                  name={n("impact_high")}
                  label={`${category} monthly impact high (USD)`}
                  value={s.impact_high_cents}
                />
              </div>
              <Text
                name={n("assumptions")}
                label={`${category} economic assumptions`}
                value={s.assumptions}
                long
                hint="Explain the calculation, input source and uncertainty. Potential impacts are estimates, not guaranteed results; overlapping estimates must not be added together."
              />
            </div>
          </details>
        );
      })}
      <div className="rounded-xl border border-border p-5 space-y-4">
        <h2 className="font-semibold">Suggested scope and pricing</h2>
        <Text
          name="recommended_package"
          label="Recommended package or custom scope"
          value={d.recommended_package}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Money
            name="setup_fee"
            label="Proposed one-time fee (USD)"
            value={d.setup_fee_cents}
          />
          <Money
            name="monthly_fee"
            label="Proposed monthly service fee (USD)"
            value={d.monthly_fee_cents}
          />
        </div>
        <Text
          name="pricing_notes"
          label="Pricing and service assumptions"
          value={d.pricing_notes}
          long
          hint="Planning only. This does not create a contract, subscription or payment."
        />
      </div>
      <ActionFeedback state={state} />
      <Submit>Save business audit</Submit>
      <p className="text-xs text-muted-foreground">
        Saving creates a new revision and invalidates report approval. Approval
        covers the saved revision, so save edits before approving.
      </p>
    </form>
  );
}
export function AuditApproval({
  id,
  revision,
}: {
  id: string;
  revision: number;
}) {
  const [state, action] = useActionState(approveBusinessAudit, {});
  return (
    <form
      action={action}
      className="space-y-4 rounded-xl border border-primary/25 p-5"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <h2 className="font-semibold">Approve saved revision {revision}</h2>
      <label className="flex gap-3 text-sm leading-6">
        <input
          type="checkbox"
          name="reviewed"
          required
          className="mt-1 shrink-0 accent-primary"
        />
        <span>
          I reviewed this saved audit, its evidence, estimates and pricing. I
          approve this revision for client report export.
        </span>
      </label>
      <ActionFeedback state={state} />
      <Submit>Approve client report</Submit>
      <p className="text-xs text-muted-foreground">
        This approval does not send a report, approve outreach or change a
        lead’s sales status.
      </p>
    </form>
  );
}
export function PainEditor({
  leadId,
  auditId,
  id,
  revision = 1,
  document: d,
}: {
  leadId: string;
  auditId?: string | null;
  id?: string;
  revision?: number;
  document: Partial<PainDocument>;
}) {
  const [state, action] = useActionState(saveBusinessPainPoint, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lead_id" value={leadId} />
      <input type="hidden" name="audit_id" value={auditId ?? ""} />
      <input type="hidden" name="id" value={id ?? ""} />
      <input type="hidden" name="revision" value={revision} />
      <Text
        name="problem"
        label="Business-reported problem"
        value={d.problem}
        long
        hint="Use the business’s account of the problem, not an unverified audit hypothesis."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Options
          name="category"
          label="Problem category"
          value={d.category ?? "Revenue"}
          options={AUDIT_CATEGORIES}
        />
        <Options
          name="theme"
          label="Problem theme"
          value={d.theme ?? "other"}
          options={PAIN_THEMES}
        />
        <Text name="region" label="Geographic region" value={d.region} />
        <Text
          name="business_size"
          label="Reported business size"
          value={d.business_size}
        />
        <Options
          name="frequency"
          label="Problem frequency"
          value={d.frequency ?? "unknown"}
          options={["unknown", "daily", "weekly", "monthly", "occasional"]}
        />
        <Field label="Date reported">
          <Input
            name="reported_on"
            type="date"
            defaultValue={d.reported_on}
            required
          />
        </Field>
      </div>
      <Text
        name="evidence_note"
        label="Interview or interaction evidence"
        value={d.evidence_note}
        long
        hint="Cite the interaction and what was reported. No employee assessments or sensitive personal data."
      />
      <Text
        name="current_solution"
        label="Current solution"
        value={d.current_solution}
        long
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Money
          name="monthly_spend"
          label="Reported current monthly spend (USD)"
          value={d.monthly_spend_cents ?? null}
        />
        <Money
          name="willingness_to_pay"
          label="Reported willingness to pay monthly (USD)"
          value={d.willingness_to_pay_cents ?? null}
        />
        <Money
          name="impact_low"
          label="Estimated monthly impact low (USD)"
          value={d.impact_low_cents ?? null}
        />
        <Money
          name="impact_high"
          label="Estimated monthly impact high (USD)"
          value={d.impact_high_cents ?? null}
        />
      </div>
      <Text
        name="assumptions"
        label="Economic impact assumptions"
        value={d.assumptions}
        long
      />
      <Text
        name="requested_features"
        label="Requested features or services"
        value={d.requested_features}
        long
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Options
          name="sales_outcome"
          label="Sales outcome"
          value={d.sales_outcome ?? "not_discussed"}
          options={[
            "not_discussed",
            "follow_up",
            "proposal_requested",
            "won",
            "lost",
          ]}
        />
        <Options
          name="implementation_outcome"
          label="Implementation outcome"
          value={d.implementation_outcome ?? "not_started"}
          options={["not_started", "in_progress", "implemented", "deferred"]}
        />
      </div>
      <label className="flex gap-3 text-sm">
        <input
          name="reported_by_business"
          type="checkbox"
          required
          defaultChecked={Boolean(d.reported_by_business)}
          className="accent-primary"
        />
        This problem was reported by the business; it is not a research
        hypothesis.
      </label>
      <label className="flex gap-3 text-sm">
        <input
          name="aggregate_authorized"
          type="checkbox"
          defaultChecked={d.aggregate_authorized ?? false}
          className="accent-primary"
        />
        The business authorized including this problem in internal, anonymous
        demand counts for this organization.
      </label>
      <ActionFeedback state={state} />
      <Submit>Save reported problem</Submit>
    </form>
  );
}
