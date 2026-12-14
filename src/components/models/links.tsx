"use client";
/* eslint-disable @next/next/no-img-element -- Locally generated QR data URL; never a remote image service. */
import QRCode from "qrcode";
import { useEffect, useState } from "react";
type Desktop = { pair: () => Promise<{ url: string }> };
declare global {
  interface Window {
    irrelevantWorker?: Desktop;
  }
}
export function ConnectLinks({ provider }: { provider: string }) {
  const [qr, setQR] = useState(""),
    [url, setURL] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [links, setLinks] = useState<
      { id: string; provider_kind: string; expires_at: string }[]
    >([]);
  async function refresh() {
    try {
      const r = await fetch("/api/connect", { cache: "no-store" });
      if (r.ok) setLinks(await r.json());
    } catch {}
  }
  useEffect(() => {
    const task = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(task);
  }, []);
  async function create(pair = false) {
    setBusy(true);
    setMessage("");
    try {
      let data;
      if (pair) {
        if (!window.irrelevantWorker)
          throw Error(
            "Open the bundled Windows app to create a PC pairing link.",
          );
        data = await window.irrelevantWorker.pair();
      } else {
        const r = await fetch("/api/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "create", provider_kind: provider }),
        });
        data = await r.json();
        if (!r.ok) throw Error(data.error);
      }
      setURL(data.url);
      if (pair)
        setQR(
          await QRCode.toDataURL(data.url, {
            width: 240,
            margin: 2,
            errorCorrectionLevel: "M",
          }),
        );
      else setQR("");
      await refresh();
      setMessage(
        "Link created. Open it on either device and approve within 10 minutes.",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Link unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3" aria-label="Connection sign-in links">
      <button type="button" disabled={busy} onClick={() => void create()}>
        Create sign-in link for {provider}
      </button>
      <button type="button" disabled={busy} onClick={() => void create(true)}>
        Pair this Windows PC by link
      </button>
      {qr && (
        <img
          src={qr}
          width={240}
          height={240}
          alt="Scan this private pairing link on your phone"
        />
      )}
      {url && (
        <>
          <label>
            Private connection link
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <button
            type="button"
            onClick={() =>
              void navigator.clipboard.writeText(url).then(
                () => setMessage("Link copied"),
                () => setMessage("Select the link and copy it manually."),
              )
            }
          >
            Copy link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/auth/link", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ next: new URL(url).pathname }),
                });
                const d = await r.json();
                setMessage(d.message || d.error);
              } finally {
                setBusy(false);
              }
            }}
          >
            Send sign-in link to my account email
          </button>
        </>
      )}
      {links.map((l) => (
        <p key={l.id}>
          {l.provider_kind} · expires{" "}
          {new Date(l.expires_at).toLocaleTimeString()}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await fetch("/api/connect", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ op: "revoke", id: l.id }),
              });
              await refresh();
            }}
          >
            Revoke link
          </button>
        </p>
      ))}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
