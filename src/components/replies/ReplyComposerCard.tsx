"use client";
import { useState } from "react";
import type { Reply } from "@/lib/email/approval";
import { visitLabel } from "@/lib/calendar/corry-slots";
export function ReplyComposerCard({
  initial,
  slots,
  send,
}: {
  initial: Reply;
  slots: string[];
  send: (subject: string, body: string, hash: string) => Promise<void>;
}) {
  const [subject, setSubject] = useState(initial.subject),
    [body, setBody] = useState(initial.body),
    [sending, setSending] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        try {
          const bytes = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(
              JSON.stringify({ ...initial, subject, body }),
            ),
          );
          await send(
            subject,
            body,
            Array.from(new Uint8Array(bytes), (x) =>
              x.toString(16).padStart(2, "0"),
            ).join(""),
          );
        } finally {
          setSending(false);
        }
      }}
    >
      <h2>Reply in this thread</h2>
      <p>
        From {initial.sender_email} → {initial.to_email}
      </p>
      <label>
        Subject
        <input
          required
          maxLength={160}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </label>
      <label>
        Message
        <textarea
          required
          rows={9}
          maxLength={14000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={!slots.length}
        onClick={() =>
          setBody(
            (b) =>
              b +
              "\n\nWould any of these times work?\n" +
              slots.map(visitLabel).join("\n"),
          )
        }
      >
        Insert {slots.length || 3} visit slots
      </button>
      <button
        className="primary"
        disabled={sending || !body.trim() || !subject.trim()}
      >
        Approve &amp; Send Reply
      </button>
    </form>
  );
}
