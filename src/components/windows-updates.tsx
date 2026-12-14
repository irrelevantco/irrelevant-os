"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type UpdateInfo = { version: string; supported: boolean };

declare global {
  interface Window {
    irrelevantUpdates?: {
      info(): Promise<UpdateInfo>;
      check(): Promise<"busy" | "done">;
    };
  }
}

export function WindowsUpdates() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const bridge = window.irrelevantUpdates;
    if (!bridge) return;
    bridge
      .info()
      .then(setInfo)
      .catch(() =>
        setNotice("Restart the Windows app to reconnect to the updater."),
      );
  }, []);

  async function check() {
    if (checking || !window.irrelevantUpdates) return;
    setChecking(true);
    setNotice("");
    try {
      if ((await window.irrelevantUpdates.check()) === "busy")
        setNotice("An update check is already running. Try again shortly.");
    } catch {
      setNotice(
        "Couldn’t open the updater. Restart the Windows app and try again.",
      );
    } finally {
      setChecking(false);
    }
  }

  if (!info && !notice) return null;
  return (
    <section
      aria-labelledby="windows-updates"
      className="surface-card space-y-3 rounded-3xl p-5 text-base"
    >
      <h2 className="font-semibold" id="windows-updates">
        Windows app updates
      </h2>
      {info && (
        <>
          <p>Installed version {info.version}</p>
          {info.supported ? (
            <>
              <p>You choose when to download and restart.</p>
              <Button
                type="button"
                className="min-h-12 rounded-full text-base"
                onClick={check}
                disabled={checking}
              >
                {checking ? "Checking for updates…" : "Check for updates"}
              </Button>
            </>
          ) : (
            <>
              <p>
                This build uses manual updates. Install the Windows Setup
                edition to check for updates here.
              </p>
              <Button asChild className="min-h-12 rounded-full text-base">
                <a
                  href="https://github.com/irrelevantco/irrelevant-os/releases"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Windows releases
                </a>
              </Button>
            </>
          )}
        </>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
