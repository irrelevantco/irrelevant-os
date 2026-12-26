export function resolvedText(text: string) {
  return !/\[[^\]\r\n]+\]|\{\{[^}]+\}\}/.test(text);
}
export const placeholderError =
  "Replace all placeholders before saving or approving.";

// Sanitize only the editable copy. A change requires an explicit save and review.
export function cleanLegacyDraft<
  T extends { email_draft: string; call_script: string },
>(draft: T): T {
  const email_draft = draft.email_draft.replace(
    /\n\n\[Your name\]\niRRELEVANT CO\n\[Public business contact details\]\s*$/i,
    "",
  );
  const call_script = draft.call_script.replace(
    /^Hi, I’m \[your name\] with /i,
    "Hi, I’m with ",
  );
  const subject =
    "email_subject" in draft && typeof draft.email_subject === "string"
      ? draft.email_subject
      : "";
  const safe = (text: string) =>
    text.replace(/\[[^\]\r\n]+\]|\{\{[^}]+\}\}/g, "").trim();
  if (!resolvedText(subject + "\n" + email_draft + "\n" + call_script))
    return {
      ...draft,
      email_draft: safe(email_draft),
      call_script: safe(call_script),
      ...(subject ? { email_subject: safe(subject) } : {}),
    };
  return email_draft === draft.email_draft && call_script === draft.call_script
    ? draft
    : { ...draft, email_draft, call_script };
}
