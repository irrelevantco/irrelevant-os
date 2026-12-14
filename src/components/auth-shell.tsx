import { Tide } from "./workspace/tide";
import { Brand } from "./brand";
export function AuthShell({
  children,
  eyebrow,
  title,
  description,
}: {
  children: React.ReactNode;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="auth-frame surface-canvas">
      <Tide />
      <aside className="auth-story">
        <Brand />
        <div className="auth-copy">
          <p className="editorial max-w-md">
            The next chapter
            <br />
            <em>is yours to build.</em>
          </p>
          <p className="mt-6 max-w-xs text-muted-foreground">
            A focused operating system for the work that moves your business
            forward.
          </p>
        </div>
        <p className="auth-credit">iRRELEVANT CO · Build your position.</p>
      </aside>
      <main id="main" className="min-w-0 grid place-items-center p-4 md:p-6">
        <div className="auth-card surface-glass w-full max-w-md">
          <p className="text-primary">{eyebrow}</p>
          <h1 className="editorial text-4xl sm:text-5xl mt-2">{title}</h1>
          <p className="mt-3 mb-5 text-muted-foreground">{description}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
