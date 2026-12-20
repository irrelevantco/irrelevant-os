import { notFound, redirect } from "next/navigation";
import { neonAuth } from "@/lib/neon/auth";
import { database, previewOnly, asUser } from "@/lib/neon/database";
import { redeem } from "@/lib/neon/invite";
export const dynamic = "force-dynamic";

async function requestLink(form: FormData) {
  "use server";
  const email = String(form.get("email")).trim().toLowerCase();
  const origin = process.env.APP_URL;
  if (
    !previewOnly() ||
    !origin ||
    !origin.startsWith("https://") ||
    new URL(origin).origin !== origin
  )
    notFound();
  if (email && email === process.env.WEBSITE_TEST_RECIPIENT?.toLowerCase()) {
    const db = database();
    const approved =
      await db`select 1 from auth.preview_invites i left join private.portal_plans p on p.user_id=i.account where i.email=${email} and
 ((i.account is null and i.expires_at>now()) or (p.user_id is not null and (p.expires_at is null or p.expires_at>now())))`;
    if (approved.length)
      await neonAuth().signIn.magicLink({
        email,
        callbackURL: origin + "/neon",
      });
  }
  redirect("/neon?requested=1");
}
async function signOut() {
  "use server";
  await neonAuth().signOut();
  redirect("/neon");
}
async function workspace() {
  const { data } = await neonAuth().getSession({
    query: { disableCookieCache: true },
  });
  if (!data) return null;
  if (
    data.user.email.toLowerCase() !==
    process.env.WEBSITE_TEST_RECIPIENT?.toLowerCase()
  )
    throw Error();
  return database().begin(async (tx) => {
    const id = await redeem((sql, params) => tx.unsafe(sql, params), data.user);
    return asUser(tx, id, crypto.randomUUID(), async () => {
      const [org] =
        await tx`select o.name,m.role,public.portal_setup(o.id) as setup from public.organizations o join public.organization_members m on o.id=m.organization_id where m.user_id=auth.uid() and public.portal_access()`;
      if (!org) throw Error();
      const leads =
        await tx`select b.name,l.status from public.leads l join public.businesses b on b.id=l.business_id order by b.name limit 25`;
      return { org, leads };
    });
  });
}
export default async function Preview({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string }>;
}) {
  if (!previewOnly()) notFound();
  const result = await workspace().catch(() => false as const);
  return (
    <main className="mx-auto max-w-xl space-y-6 p-8">
      <p>iRRELEVANT OS · Staging</p>
      {result === null ? (
        <form action={requestLink} className="space-y-5">
          <h1 className="text-3xl">Welcome back.</h1>
          <label>
            Invited email
            <input
              className="block w-full rounded-xl border p-3"
              type="email"
              name="email"
              autoComplete="email"
              required
            />
          </label>
          <button className="rounded-full bg-lime-200 px-5 py-3 text-black">
            Send magic link
          </button>
          {(await searchParams).requested && (
            <p>Check your test inbox for a sign-in link if invited.</p>
          )}
        </form>
      ) : (
        <>
          {result ? (
            <>
              <h1 className="text-3xl">{result.org.name}</h1>
              <p>
                {result.org.role} · {result.org.setup?.modules?.join(" · ")}
              </p>
              <h2>Leads</h2>
              {result.leads.length ? (
                result.leads.map((lead, i) => (
                  <p key={i}>
                    {lead.name} · {lead.status}
                  </p>
                ))
              ) : (
                <p>No leads yet.</p>
              )}
            </>
          ) : (
            <p>
              Workspace unavailable. Check your invitation and access period.
            </p>
          )}
          <form action={signOut}>
            <button>Sign out</button>
          </form>
        </>
      )}
    </main>
  );
}
