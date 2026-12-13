"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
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
