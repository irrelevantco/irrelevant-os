import { TrailProvider } from "./trail";
export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <TrailProvider>{children}</TrailProvider>;
}
