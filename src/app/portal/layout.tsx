export const dynamic = "force-dynamic";
import { TrailProvider } from "./trail";
export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const commit = process.env.RENDER_GIT_COMMIT;
  return (
    <TrailProvider>
      {children}
      {process.env.IS_PULL_REQUEST === "true" &&
        commit &&
        /^[a-f0-9]{40}$/.test(commit) && (
          <small className="portal-build">Preview · {commit.slice(0, 7)}</small>
        )}
    </TrailProvider>
  );
}
