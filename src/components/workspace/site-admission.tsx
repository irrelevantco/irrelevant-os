"use client";
import { useActionState } from "react";
import { WorkspaceProcessing } from "./processing";
import {
  startSiteVerification,
  verifyCompanyWebsite,
  registerCompanySite,
} from "@/app/admission-actions";
import { Field, Feedback, Submit } from "@/components/forms";
import { Input, Select } from "@/components/ui/input";
import type { z } from "zod";
import type { admissionStateSchema } from "@/lib/admission/contracts";
export function SiteAdmission({
  state,
}: {
  state: z.infer<typeof admissionStateSchema>;
}) {
  const [started, start] = useActionState(startSiteVerification, {});
  const [verified, verify] = useActionState(verifyCompanyWebsite, {});
  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        <li>✓ Sign in</li>
        <li>→ Approved website</li>
        <li>→ Prove control</li>
        <li>→ Choose business</li>
        <li>→ Start</li>
      </ol>
      <p className="text-sm text-muted-foreground">
        Only websites approved by iRRELEVANT for this confirmed account email
        can activate a company workspace. Your public website stays separate
        from the OS server.
      </p>
      {!state.sites.length ? (
        <p className="rounded-2xl border border-border p-4 text-sm">
          No approved website is assigned to this account. Ask your iRRELEVANT
          operator to approve your company domain and this exact email. A URL
          alone does not grant access.
        </p>
      ) : (
        <>
          <form action={start} className="space-y-4">
            <WorkspaceProcessing
              label="Preparing website verification…"
              detail="Creating an account-bound challenge."
            />
            <Field label="Your approved company website">
              <Select name="site" required>
                {state.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company_name} · {s.domain}
                  </option>
                ))}
              </Select>
            </Field>
            <Submit>Prepare website verification</Submit>
            <Feedback state={started} />
          </form>
          {state.sites
            .filter((s) => s.challenge && !s.verified)
            .map((s) => (
              <section
                key={s.id}
                className="space-y-4 rounded-2xl border border-border p-4"
              >
                <h2 className="font-semibold">Verify {s.domain}</h2>
                <p className="text-sm text-muted-foreground">
                  Use either your DNS settings or the website’s custom head
                  code. These instructions expire after 24 hours. Ask your
                  operator to install the record if they manage your site.
                </p>
                <p className="text-xs font-semibold">DNS TXT record</p>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-background p-3 text-xs">{`Name: _irrelevant-os\nValue: irrelevant-os=${s.challenge}`}</pre>
                <p className="text-xs font-semibold">
                  Or publish this homepage head tag
                </p>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-background p-3 text-xs">{`<meta name="irrelevant-os-verification" content="${s.challenge}">`}</pre>
                <form action={verify} className="space-y-4">
                  <WorkspaceProcessing
                    label="Verifying your company website…"
                    detail="Checking the published proof before opening your workspace."
                  />
                  <input name="site" type="hidden" value={s.id} />
                  <Field label={`Verification method for ${s.domain}`}>
                    <Select name="method">
                      <option value="dns">DNS TXT record</option>
                      <option value="meta">Published homepage meta tag</option>
                    </Select>
                  </Field>
                  <Submit>Verify website and continue</Submit>
                  <Feedback state={verified} />
                </form>
              </section>
            ))}
        </>
      )}
    </div>
  );
}
export function CompanySiteRegistration() {
  const [state, action] = useActionState(registerCompanySite, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Company name">
        <Input name="name" required minLength={2} maxLength={100} />
      </Field>
      <Field label="Approved company domain">
        <Input
          name="domain"
          placeholder="company.com"
          required
          maxLength={253}
        />
      </Field>
      <Field label="Company owner's account email">
        <Input name="email" type="email" required maxLength={254} />
      </Field>
      <p className="text-xs text-muted-foreground">
        Approval associates this site with one account email. Website-control
        proof is still required. Activating creates a separate company workspace
        and adds assigned operators as owners for support.
      </p>
      <Submit>Approve company website</Submit>
      <Feedback state={state} />
    </form>
  );
}
