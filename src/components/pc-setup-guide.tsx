import Link from "next/link";

export function PCSetupGuide({
  showStudioLink = true,
}: {
  showStudioLink?: boolean;
}) {
  return (
    <div className="space-y-3 text-sm leading-6">
      <h3 className="font-semibold">Use PC features with this workspace</h3>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <a
            className="text-primary underline"
            href="/api/desktop/connection"
            download
          >
            Download my desktop connection
          </a>{" "}
          from this signed-in workspace.
        </li>
        <li>
          In the updated Windows app, choose{" "}
          <strong>Workspace → Change connection…</strong>, then{" "}
          <strong>Use bundled app with Supabase</strong>. Import the downloaded
          JSON file and open the workspace.
        </li>
        <li>
          Sign in with this workspace&apos;s account. Open Studio for PC
          editing, or iR Agent settings to connect ChatGPT.
        </li>
      </ol>
      <p className="text-xs text-muted-foreground">
        The file contains only the database address, public key and your account
        email. It contains no password, session or ChatGPT tokens. A hosted
        Supabase connection needs internet, not Docker. This reuses the same
        database; it does not copy local records.
      </p>
      {showStudioLink && (
        <Link
          href="/dashboard/studio#studio-setup"
          className="inline-flex min-h-11 items-center text-primary underline"
        >
          Open Studio walkthrough →
        </Link>
      )}
    </div>
  );
}
