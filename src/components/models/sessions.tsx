"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
type Session = {
  id: string;
  created_at: string;
  last_seen: string;
  user_agent: string | null;
  current: boolean;
};
export function Sessions() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]),
    [message, setMessage] = useState("");
  useEffect(() => {
    fetch("/api/auth/sessions", { cache: "no-store" })
      .then(async (r) => {
        if (r.ok) setSessions(await r.json());
        else setMessage("Sessions unavailable. Apply the database update.");
      })
      .catch(() => setMessage("Sessions unavailable"));
  }, []);
  return (
    <section className="directive-ui" aria-label="Active sign-in sessions">
      <h3>Signed-in devices</h3>
      {sessions.map((s) => (
        <div className="ir-session" key={s.id}>
          <p>
            {s.current ? "This device" : s.user_agent || "Other device"} · Last
            seen {new Date(s.last_seen).toLocaleString()}
          </p>
          <button
            onClick={async () => {
              const r = await fetch("/api/auth/sessions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: s.id }),
              });
              if (!r.ok) {
                setMessage("Could not revoke session");
                return;
              }
              if (s.current) router.push("/login");
              else setSessions(await r.json());
            }}
          >
            Revoke {s.current ? "this session" : "session"}
          </button>
        </div>
      ))}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
