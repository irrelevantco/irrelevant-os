import { Recap } from "@/components/workspace/recap";
import Link from "next/link";
import { requireUser } from "@/lib/context";
import { operatorStateSchema } from "@/lib/admission/contracts";
import { CompanySiteRegistration } from "@/components/workspace/site-admission";
import { Brand } from "@/components/brand";
import { Card } from "@/components/ui/card";
import { switchOrganization, signOut } from "@/app/actions";
import { Button } from "@/components/ui/button";
export const dynamic = "force-dynamic";
export const metadata = { title: "Operator portal" };
export default async function OperatorPortal() {
  const { db } = await requireUser();
  const r = await db.rpc("company_admission", { payload: { op: "list" } });
  if (r.error)
    return (
      <main className="mx-auto max-w-2xl space-y-6 p-8">
        <Brand />
        <h1 className="text-3xl font-bold">Assigned operators only.</h1>
        <p>
          This entry uses the same secure account sign-in. Operator status must
          be assigned by the platform administrator; company setup cannot grant
          it.
        </p>
        <Link className="workflow-bubble" href="/dashboard">
          Open my workspace
        </Link>
        <form action={signOut}>
          <Button variant="outline">Sign out</Button>
        </form>
      </main>
    );
  const state = operatorStateSchema.parse(r.data);
  return (
    <main className="mx-auto max-w-6xl space-y-7 p-6 md:p-10">
      <Brand />
      <header>
        <p className="eyebrow text-primary">iRRELEVANT / Operator portal</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">
          Your companies. One entry.
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Approve websites you manage, track admission and open the workspaces
          where you have owner access.
        </p>
      </header>
      <Recap
        chapters={[
          {
            label: "Companies",
            count: state.sites.length,
            detail: "Approved company websites",
            href: "#company-list",
            action: "Browse companies",
          },
          {
            label: "Website",
            detail: "Review a new website for access",
            href: "#company-site",
            action: "Open registration",
          },
          {
            label: "Workspace",
            detail: "Return to your own workspace",
            href: "/dashboard",
            action: "Open workspace",
          },
        ]}
      />
      <Link className="workflow-bubble" href="/dashboard">
        Open my own workspace →
      </Link>
      {(!state.enabled || !state.verifier_configured) && (
        <Card className="p-5">
          <h2 className="font-semibold">Admission service setup required</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Business self-registration remains closed until the administrator
            enables company admissions and configures the matching
            server/database verification key. Existing private workspaces remain
            available.
          </p>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card id="company-site" className="p-6">
          <h2 className="mb-5 text-xl font-semibold">
            Approve a company website
          </h2>
          <CompanySiteRegistration />
        </Card>
        <section id="company-list" className="space-y-4">
          <h2 className="text-xl font-semibold">Approved companies</h2>
          {!state.sites.length && (
            <p className="text-sm text-muted-foreground">
              No company websites approved yet.
            </p>
          )}
          {state.sites.map((s) => (
            <Card key={s.id} className="space-y-3 p-5">
              <h3 className="font-semibold">{s.company_name}</h3>
              <p className="break-all text-sm">
                {s.domain} · {s.email}
              </p>
              <p className="text-xs text-muted-foreground">
                {!s.enabled
                  ? "Suspended"
                  : s.verified_at
                    ? "Website control verified"
                    : "Waiting for website proof"}
              </p>
              {s.organization_id && (
                <form action={switchOrganization}>
                  <input
                    type="hidden"
                    name="organization_id"
                    value={s.organization_id}
                  />
                  <Button variant="outline">Open company workspace</Button>
                </form>
              )}
            </Card>
          ))}
        </section>
      </div>
    </main>
  );
}
