"use client";
import { Sequence } from "@/components/interaction/sequence";
import {
  cloneElement,
  useActionState,
  useId,
  useEffect,
  useRef,
  type ReactElement,
} from "react";
import { useFormStatus } from "react-dom";
import { WorkspaceProcessing } from "./workspace/processing";
import { useStudioNotice } from "./studio/motion/provider";
import { StudioButton } from "./studio/motion/button";
import { ArrowUpRight, Plus } from "lucide-react";
import {
  addNote,
  createOrganization,
  createProspect,
  renameOrganization,
  signIn,
  signUp,
  updateBusiness,
  updateLead,
} from "@/app/actions";
import { STATUSES, type ActionState } from "@/lib/domain";
import type { Business, Lead } from "@/lib/data";
import { Input, Select, Textarea } from "./ui/input";
export function Submit({
  children,
  className,
  disabled = false,
  pendingLabel = "Saving…",
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <StudioButton
      type="submit"
      disabled={disabled}
      busy={pending}
      className={className}
    >
      {pending ? pendingLabel : children}
    </StudioButton>
  );
}
export function Feedback({ state }: { state: ActionState }) {
  const notify = useStudioNotice();
  const last = useRef(state.success);
  useEffect(() => {
    // Inline feedback already announces this result. Keep the toast visual only.
    if (state.success && state.success !== last.current)
      notify(`Saved · ${state.success}`, "success", false);
    last.current = state.success;
  }, [state.success, notify]);
  return (
    <div aria-live="polite">
      {state.error && (
        <p
          role="alert"
          className="rounded-md border border-red-400/25 bg-red-400/5 p-3 text-sm text-red-300"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
          className="rounded-md border border-primary/25 bg-primary/5 p-3 text-sm text-primary"
        >
          {state.success}
        </p>
      )}
    </div>
  );
}
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactElement;
}) {
  const generatedId = useId();
  const id = (children.props as { id?: string }).id ?? generatedId;
  const hintId = `${id}-hint`;
  const control = cloneElement(
    children as ReactElement<{ id?: string; "aria-describedby"?: string }>,
    { id, "aria-describedby": hint ? hintId : undefined },
  );
  return (
    <div className="grid gap-2 text-sm">
      <label htmlFor={id} className="font-medium text-foreground/85">
        {label}
      </label>
      {control}
      {hint && (
        <p
          id={hintId}
          className="text-xs leading-relaxed text-muted-foreground"
        >
          {hint}
        </p>
      )}
    </div>
  );
}

export function AuthForm({
  mode,
  entry,
  next,
}: {
  mode: "login" | "signup";
  entry?: "operator";
  next?: string;
}) {
  const [state, action] = useActionState(
    mode === "login" ? signIn : signUp,
    {},
  );
  return (
    <form action={action} className="space-y-5">
      {mode === "signup" && (
        <WorkspaceProcessing
          label="Creating your account…"
          detail="Connecting your secure account to iRRELEVANT OS."
        />
      )}
      {next && <input name="next" type="hidden" value={next} />}
      {entry && <input name="entry" type="hidden" value={entry} />}
      <Field label="Email address">
        <Input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
          maxLength={254}
        />
      </Field>
      <Field
        label="Password"
        hint={
          mode === "signup"
            ? "At least 12 characters. Use a unique password."
            : undefined
        }
      >
        <Input
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "signup" ? 12 : 1}
          maxLength={128}
        />
      </Field>
      <Feedback state={state} />
      <Submit
        className="w-full"
        pendingLabel={
          mode === "login" ? "Signing you in…" : "Creating account…"
        }
      >
        {mode === "login" ? "Enter your workspace" : "Create account"}
        <ArrowUpRight />
      </Submit>
    </form>
  );
}
export function OrganizationForm({ name }: { name?: string }) {
  const [state, action] = useActionState(
    name ? renameOrganization : createOrganization,
    {},
  );
  return (
    <form action={action} className="space-y-4">
      <Field label="Organization name">
        <Input
          name="name"
          placeholder="iRRELEVANT CO"
          defaultValue={name}
          required
          minLength={2}
          maxLength={100}
        />
      </Field>
      {!name && (
        <Field label="New workspace experience">
          <Select name="workspace_kind" defaultValue="business">
            <option value="business">Business</option>
            <option value="creator">Creator</option>
            <option value="agency">Agency</option>
          </Select>
        </Field>
      )}
      {!name && (
        <a
          className="inline-flex min-h-11 items-center text-sm text-primary underline"
          href="/onboarding?activate=company"
        >
          Activate an approved company
        </a>
      )}
      <Feedback state={state} />
      <Submit>
        {name ? "Save organization" : "Create organization"}
        <ArrowUpRight />
      </Submit>
    </form>
  );
}
function businessFields(business?: Business) {
  return (
    <>
      <div className="sm:col-span-2">
        <Field label="Business name">
          <Input
            id={business ? undefined : "prospect-name"}
            name="name"
            required
            minLength={2}
            maxLength={160}
            defaultValue={business?.name}
            placeholder="Business name"
          />
        </Field>
      </div>
      <Field label="Industry">
        <Input
          name="industry"
          required
          minLength={2}
          maxLength={100}
          defaultValue={business?.industry}
          placeholder="e.g. Commercial cleaning"
        />
      </Field>
      <Field label="Location">
        <Input
          name="location"
          required
          minLength={2}
          maxLength={160}
          defaultValue={business?.location}
          placeholder="City, state"
        />
      </Field>
      <Field label="Website">
        <Input
          id={business ? undefined : "prospect-site"}
          name="website"
          type="url"
          maxLength={2048}
          defaultValue={business?.website ?? ""}
          placeholder="https://"
        />
      </Field>
      <Field label="Contact page">
        <Input
          name="contact_page"
          type="url"
          maxLength={2048}
          defaultValue={business?.contact_page ?? ""}
          placeholder="https://…/contact"
        />
      </Field>
      <Field label="Public business email">
        <Input
          name="email"
          type="email"
          maxLength={254}
          defaultValue={business?.email ?? ""}
          placeholder="hello@company.com"
        />
      </Field>
      <Field label="Public business phone">
        <Input
          name="phone"
          type="tel"
          maxLength={40}
          defaultValue={business?.phone ?? ""}
          placeholder="Business phone"
        />
      </Field>
      <div className="sm:col-span-2">
        <Field
          label="Public social URLs"
          hint="One full URL per line, up to 10. Only record permitted public information."
        >
          <Textarea
            name="social_urls"
            maxLength={20000}
            defaultValue={
              Array.isArray(business?.social_urls)
                ? business.social_urls.join("\n")
                : ""
            }
            placeholder="https://…"
          />
        </Field>
      </div>
    </>
  );
}
export function ProspectForm() {
  const [state, action] = useActionState(createProspect, {});
  return (
    <form action={action} className="space-y-8">
      <Sequence questions label="Business question">
        {businessFields().props.children}

        <div className="sm:col-span-2">
          <Field
            label="Source URL"
            hint="Record where you found the business. The time of entry is saved automatically."
          >
            <Input
              id="prospect-source"
              name="source_url"
              type="url"
              maxLength={2048}
              placeholder="https://"
            />
          </Field>
        </div>
        <Field
          label="Estimated contract value (USD)"
          hint="Your estimate, not booked revenue."
        >
          <Input
            name="estimated_value_cents"
            inputMode="decimal"
            placeholder="e.g. 3000"
          />
        </Field>
        <Field label="Next follow-up">
          <Input name="next_follow_up" type="date" />
        </Field>
        <div className="space-y-4">
          <Field
            label="Source notes"
            hint="Separate what you observed from what you assume. No private customer data."
          >
            <Textarea
              name="source_notes"
              maxLength={2000}
              placeholder="Where did this opportunity come from?"
            />
          </Field>
          <Feedback state={state} />
          <Submit>
            <Plus />
            Add to pipeline
          </Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function LeadForm({ lead }: { lead: Lead }) {
  const [state, action] = useActionState(updateLead, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={lead.id} />
      <Sequence questions label="Question">
        <div className="space-y-4">
          <Field label="Pipeline status">
            <Select name="status" defaultValue={lead.status}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="space-y-4">
          <Field label="Estimated contract value (USD)">
            <Input
              name="estimated_value_cents"
              inputMode="decimal"
              defaultValue={
                lead.estimated_value_cents === null
                  ? ""
                  : lead.estimated_value_cents / 100
              }
            />
          </Field>
        </div>
        <div className="space-y-4">
          <Field label="Next follow-up">
            <Input
              name="next_follow_up"
              type="date"
              defaultValue={lead.next_follow_up ?? ""}
            />
          </Field>
          <Feedback state={state} />
          <Submit>Save lead</Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function BusinessForm({ business }: { business: Business }) {
  const [state, action] = useActionState(updateBusiness, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={business.id} />
      <Sequence questions label="Business question">
        {businessFields(business).props.children}
        <div>
          <Feedback state={state} />
          <Submit>Save business</Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function NoteForm({ leadId }: { leadId: string }) {
  const [state, action] = useActionState(addNote, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lead_id" value={leadId} />
      <Field label="Add a note">
        <Textarea
          name="body"
          required
          maxLength={5000}
          placeholder="Research, call notes, or the next useful action…"
        />
      </Field>
      <Feedback state={state} />
      <Submit>Add note</Submit>
    </form>
  );
}
