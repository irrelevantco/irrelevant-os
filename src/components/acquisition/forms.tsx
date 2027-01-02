"use client";
import { Sequence } from "@/components/interaction/sequence";
import {
  resolvedText,
  placeholderError,
} from "@/lib/acquisition/draft-validation";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  saveAutomation,
  saveMeeting,
  cancelMeeting,
  syncMeeting,
  disconnectGoogle,
  cancelGoogleMeeting,
} from "@/app/acquisition-actions";
import { Field, Submit } from "@/components/forms";
import { Input, Select, Textarea } from "@/components/ui/input";
import { FREE_CATEGORIES, US_STATES } from "@/lib/agents/discovery-options";
import type { Acquisition } from "@/lib/acquisition/state";
import type { ActionState } from "@/lib/domain";
function Feedback({ state }: { state: ActionState }) {
  return (
    <div aria-live="polite">
      {state.error && (
        <p role="alert" className="my-3 text-sm text-red-300">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="my-3 text-sm text-primary">
          {state.success}
        </p>
      )}
    </div>
  );
}
export function AutomationForm({
  settings,
  googleConnected,
}: {
  settings: Acquisition["settings"];
  googleConnected: boolean;
}) {
  const [state, action] = useActionState(saveAutomation, {});
  const [selected, setSelected] = useState(() =>
    Object.keys(FREE_CATEGORIES).filter(
      (k) => settings?.categories.includes(k) ?? true,
    ),
  );
  return (
    <form action={action} className="space-y-5">
      <Sequence questions label="Question">
        <div className="space-y-4">
          <label className="flex gap-3 text-sm">
            <input
              name="enabled"
              type="checkbox"
              defaultChecked={settings?.enabled ?? false}
            />
            Enable hourly discovery during weekdays, 7 a.m.–3 p.m. Eastern
          </label>
          <p className="text-xs leading-6 text-muted-foreground">
            {selected.length} categories selected. Up to {selected.length}{" "}
            searches per hour, with up to {selected.length * 5} candidates. The
            100-job daily limit still applies. Coverage and duplicates can
            produce fewer results. Enabling sets the total daily job ceiling to
            100 and resumes preparation; no API credits are purchased.
          </p>
        </div>
        <div className="space-y-4">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-sm">Business fields</legend>
            {Object.entries(FREE_CATEGORIES).map(([key, label]) => (
              <label key={key} className="flex gap-3 text-sm">
                <input
                  name="categories"
                  value={key}
                  type="checkbox"
                  checked={selected.includes(key)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, key]
                        : selected.filter((k) => k !== key),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Discovery city">
              <Input
                name="city"
                required
                maxLength={80}
                defaultValue={settings?.city ?? "Erie"}
              />
            </Field>
            <Field label="Discovery state">
              <Select name="state" defaultValue={settings?.state ?? "PA"}>
                {US_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
        <div className="space-y-4">
          <label className="flex gap-3 text-sm">
            <input
              name="sending_enabled"
              type="checkbox"
              disabled={!googleConnected}
              defaultChecked={
                googleConnected && (settings?.sending_enabled ?? false)
              }
            />
            Allow separately approved Gmail sends (maximum 5 per day)
          </label>
          <p className="text-xs leading-6 text-muted-foreground">
            Discovery and preparation never send email. A sender name, postal
            address, approved sourced review and explicit approval of the exact
            saved message are still required. Replies and opt-outs must
            currently be logged manually; mailbox synchronization is not
            enabled.
          </p>
          <Feedback state={state} />
          <Submit>Save acquisition controls</Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function MeetingForm({
  leads,
  requestKey,
  initialLeadId,
}: {
  leads: { id: string; name: string }[];
  requestKey: string;
  initialLeadId?: string;
}) {
  const [state, action] = useActionState(saveMeeting, {});
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(40);
  const [chosen, setChosen] = useState(initialLeadId ?? "");
  const visible = leads.filter((l) =>
    l.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="request_key" value={requestKey} />
      <Sequence questions label="Question">
        <div className="space-y-4">
          <Field label="Find an appointment prospect">
            <Input
              type="search"
              value={search}
              placeholder="Type a business name…"
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(40);
                setChosen("");
              }}
            />
          </Field>
          <p role="status">
            {visible.length} matching businesses
            {visible.length > limit ? " · refine your search to see more" : ""}
          </p>
          {visible.length > limit && (
            <button
              className="min-h-11 text-primary underline"
              type="button"
              onClick={() => setLimit((n) => n + 40)}
            >
              Show 40 more matches
            </button>
          )}
          <Field label="Appointment prospect">
            <Select
              name="lead_id"
              required
              value={chosen}
              onChange={(e) => setChosen(e.target.value)}
            >
              <option value="">Choose a business</option>
              {visible.slice(0, limit).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Appointment type">
              <Select name="kind">
                <option value="call">Call</option>
                <option value="meeting">Meeting</option>
              </Select>
            </Field>
            <Field label="Duration in minutes">
              <Input
                name="duration"
                type="number"
                min={15}
                max={120}
                defaultValue={30}
                required
              />
            </Field>
          </div>
        </div>
        <div className="space-y-4">
          <Field
            label="Agreed start · Eastern Time"
            hint="Monday–Friday. The entire appointment must fit between 7 a.m. and 3 p.m. Eastern, including daylight saving time."
          >
            <Input name="local_start" type="datetime-local" required />
          </Field>
        </div>
        <div className="space-y-4">
          <Field
            label="Potential scope value (USD)"
            hint="Optional manual estimate, not a confirmed budget, signed contract or revenue. Blank preserves the existing estimate."
          >
            <Input
              name="estimated_value"
              type="number"
              min={0}
              max={1000000}
              step="0.01"
            />
          </Field>
        </div>
        <div className="space-y-4">
          <Field
            label="How was this time agreed?"
            hint="Record the actual call/reply and agreement. Do not treat a proposed slot as accepted."
          >
            <Textarea
              name="agreement_note"
              required
              minLength={10}
              maxLength={2000}
            />
          </Field>
        </div>
        <div className="space-y-4">
          <label className="flex gap-3 text-sm">
            <input name="confirmed" type="checkbox" required />
            The business agreed to this date and time. I approve recording this
            appointment.
          </label>
          <Feedback state={state} />
          <Submit>Record agreed appointment</Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function CalendarForm({
  id,
  email,
  connected,
}: {
  id: string;
  email: string | null;
  connected: boolean;
}) {
  const [state, action] = useActionState(syncMeeting, {});
  return (
    <form action={action} className="mt-5 space-y-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="expected_email" value={email ?? ""} />
      <label className="flex gap-3 text-xs leading-6">
        <input
          type="checkbox"
          name="invite_guest"
          disabled={!email || !connected}
        />
        Also invite the public contact {email ?? "(no email recorded)"}; the
        guest agreed to receive this invitation.
      </label>
      <label className="flex gap-3 text-xs leading-6">
        <input
          type="checkbox"
          name="confirmed"
          required
          disabled={!connected}
        />
        I approve adding this exact agreed appointment to the company Google
        Calendar.
      </label>
      <Feedback state={state} />
      <Submit disabled={!connected}>Add / reconcile Google Calendar</Submit>
    </form>
  );
}
export function CancelMeetingForm({ id }: { id: string }) {
  const [state, action] = useActionState(cancelMeeting, {});
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="id" value={id} />
      <Feedback state={state} />
      <Submit>Cancel local appointment</Submit>
    </form>
  );
}
export function SendEmailForm({
  leadId,
  draftAt,
  requestKey,
  recipient,
  body,
  bodySnapshot,
  senderEmail,
  enabled,
}: {
  leadId: string;
  draftAt: string;
  requestKey: string;
  recipient: string;
  body: string;
  bodySnapshot: string;
  senderEmail: string;
  enabled: boolean;
}) {
  const [subject, setSubject] = useState(
    "A brief growth review for your business",
  );
  const [confirmed, setConfirmed] = useState(false);
  const valid = !!subject.trim() && resolvedText(subject);
  const router = useRouter();
  const [state, action] = useActionState(
    async (_: ActionState, form: FormData): Promise<ActionState> => {
      try {
        const approved = await fetch("/api/outreach/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lead_id: leadId,
            request_key: requestKey,
            draft_updated_at: draftAt,
            recipient,
            sender_email: senderEmail,
            subject: form.get("subject"),
            expected_body: body,
            confirmed: form.get("confirmed") === "on",
          }),
        });
        const approval = await approved.json();
        if (!approved.ok) return { error: approval.error };
        const sent = await fetch("/api/outreach/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(approval),
        });
        const result = await sent.json();
        router.refresh();
        return result.status === "sent"
          ? {
              success:
                "Gmail confirmed this message. Next-business-day call follow-up saved.",
            }
          : {
              error:
                result.error ||
                result.message ||
                "Check delivery history before continuing. No resend was made.",
            };
      } catch {
        return {
          error:
            "Dispatch could not be confirmed. Check Gmail and delivery history; do not resend automatically.",
        };
      }
    },
    {},
  );
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lead_id" value={leadId} />
      <input type="hidden" name="recipient" value={recipient} />
      <input type="hidden" name="sender_email" value={senderEmail} />
      <input type="hidden" name="expected_body_base64" value={bodySnapshot} />
      <input type="hidden" name="draft_updated_at" value={draftAt} />
      <input type="hidden" name="request_key" value={requestKey} />
      <Sequence questions label="Question">
        <div className="space-y-4">
          <p className="break-all text-sm">To: {recipient}</p>
          <p className="break-all text-xs text-muted-foreground">
            From: {senderEmail || "Mailbox not verified"}
          </p>
          <Field label="Approved email subject">
            <Input
              name="subject"
              required
              maxLength={160}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setConfirmed(false);
              }}
            />
          </Field>
        </div>
        <div className="space-y-4">
          <p>To: {recipient}</p>
          <p>Subject: {subject}</p>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words border border-border p-4 text-xs leading-7">
            {body}
          </pre>
          <label className="flex gap-3 text-xs leading-6">
            <input
              type="checkbox"
              name="confirmed"
              required
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={!enabled || !valid}
              aria-describedby={!enabled ? "email-send-blockers" : undefined}
            />
            I reviewed the recipient, subject and full message above, including
            the sender and postal address. I approve sending this exact email
            now.
          </label>
          <Feedback state={state} />
          {!valid && (
            <p role="status">
              {subject.trim() ? placeholderError : "Enter a subject."}
            </p>
          )}
          <Submit disabled={!enabled || !valid || !confirmed}>
            Approve and send this email
          </Submit>
        </div>
      </Sequence>
    </form>
  );
}
export function DisconnectGoogleForm() {
  const [state, action] = useActionState(disconnectGoogle, {});
  return (
    <form action={action}>
      <Feedback state={state} />
      <Submit>Disconnect Google and disable sending</Submit>
    </form>
  );
}
export function CancelGoogleMeetingForm({
  id,
  connected,
}: {
  id: string;
  connected: boolean;
}) {
  const [state, action] = useActionState(cancelGoogleMeeting, {});
  return (
    <form
      action={action}
      className="mt-5 space-y-3 border-t border-border pt-4"
    >
      <input type="hidden" name="id" value={id} />
      <label className="flex gap-3 text-xs leading-6">
        <input
          type="checkbox"
          name="confirmed"
          required
          disabled={!connected}
        />
        I approve cancelling this exact Google appointment and notifying any
        invited guests.
      </label>
      <Feedback state={state} />
      <Submit disabled={!connected}>Cancel Google and local appointment</Submit>
    </form>
  );
}
