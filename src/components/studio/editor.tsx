"use client";
import { useState, useTransition } from "react";
export function StudioEditor() {
  const [focused, setFocused] = useState(true);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const sync = () =>
    startTransition(async () => {
      try {
        const r = await fetch("/api/studio/sync", {
          method: "POST",
          headers: { "X-Cut-Request": "studio" },
        });
        const data = await r.json();
        setMessage(data.message ?? data.error ?? "Project sync failed.");
      } catch {
        setMessage("Connection interrupted. Try syncing again.");
      }
    });
  return (
    <section
      aria-label="Local production editor"
      className={
        focused
          ? "fixed inset-x-0 bottom-0 top-[128px] md:top-[72px] z-20 flex flex-col bg-background md:left-[216px]"
          : "flex h-[820px] flex-col rounded-lg border border-primary/20 bg-background"
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2">
        <p className="text-xs text-muted-foreground">
          Studio · Local PC processing
        </p>
        <button
          type="button"
          onClick={() => setFocused(!focused)}
          className="rounded border border-primary/25 px-3 py-2 text-xs text-primary hover:bg-primary/10"
        >
          {focused ? "Show workspace details" : "Focus editor"}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2 text-xs">
        <button
          type="button"
          disabled={pending}
          onClick={sync}
          className="text-primary underline disabled:opacity-50"
        >
          {pending ? "Syncing…" : "Sync project names"}
        </button>
        <p role="status" aria-live="polite" className="text-muted-foreground">
          {message}
        </p>
      </div>
      <iframe
        title="iRRELEVANT Studio editor"
        src="/api/studio/view"
        className="min-h-0 w-full flex-1 border-0 bg-black"
        referrerPolicy="same-origin"
      />
    </section>
  );
}
