"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function GoogleSignIn({
  nativeView,
  autoStart = false,
}: {
  nativeView: boolean;
  autoStart?: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (autoStart && !nativeView && !started.current) {
      started.current = true;
      form.current?.requestSubmit();
    }
  }, [autoStart, nativeView]);
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [router]);
  if (nativeView)
    return (
      <Button asChild>
        <a
          href="/dashboard/connections?google=signin"
          target="_blank"
          rel="noopener noreferrer"
        >
          Sign in with Google
        </a>
      </Button>
    );
  return (
    <form
      ref={form}
      method="post"
      action="/api/integrations/google/start"
      onSubmit={(event) => {
        if (autoStart) return;
        const popup = window.open(
          "about:blank",
          "ir-google-sign-in",
          "popup,width=520,height=720",
        );
        event.currentTarget.target = popup ? "ir-google-sign-in" : "_self";
      }}
    >
      <Button type="submit">Sign in with Google</Button>
      <p className="mt-2 text-sm text-muted-foreground">
        Choose your Google account in the browser window, then return here.
      </p>
    </form>
  );
}
export function VerifyGoogleConnection() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function verify() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/integrations/google/status", {
        method: "POST",
      });
      const result = await response.json();
      setMessage(
        response.ok
          ? result.state === "missing_sender_identity"
            ? "Mailbox verified. Save the matching sender email, sender name and postal address in Agent control."
            : result.state === "connected"
              ? "Google mailbox verified. Sending still requires separate approval."
              : "Mailbox checked, but permissions or token health need attention. Reconnect Google permission."
          : result.error ||
              "Verification failed. Reconnect Google and try again.",
      );
      router.refresh();
    } catch {
      setMessage(
        "Could not verify Google. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={verify}
      >
        {pending ? "Verifying…" : "Verify Connection"}
      </Button>
      <p role="status" className="text-xs leading-6 text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
