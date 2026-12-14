"use client";
import "@/components/agent/directive.css";
import { useState } from "react";
declare global {
  interface Window {
    irrelevantAuth?: { open: (url: string) => Promise<void> };
  }
}
export function LinkSignIn({ next }: { next: string }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="directive-ui space-y-4" aria-label="Quick sign in">
      <form
        action="/api/auth/google"
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await fetch("/api/auth/google", {
              method: "POST",
              headers: { Accept: "application/json" },
              body: new FormData(e.currentTarget),
            });
            const data = await r.json();
            if (!r.ok || !data.url) throw Error();
            if (window.irrelevantAuth)
              await window.irrelevantAuth.open(data.url);
            else {
              window.location.href = data.url;
              return;
            }
            setMessage(
              "Finish Google sign-in in your browser, then tap Open Windows app.",
            );
          } catch {
            setMessage(
              "Google app sign-in is unavailable. Use an email link or password while checking Supabase Google setup.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <input name="next" type="hidden" value={next} />
        <button className="w-full" type="submit">
          Continue with Google
        </button>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true);
          try {
            const r = await fetch("/api/auth/link", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: f.get("email"), next }),
            });
            const d = await r.json();
            setMessage(d.message || d.error);
          } catch {
            setMessage("Connection unavailable. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Account email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "Requesting link…" : "Email me a sign-in link"}
        </button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
