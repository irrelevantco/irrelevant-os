import { z } from "zod";
export const admissionStateSchema = z.object({
  enabled: z.boolean(),
  operator: z.boolean(),
  sites: z.array(
    z.object({
      id: z.uuid(),
      domain: z.string(),
      company_name: z.string(),
      challenge: z.string().nullable(),
      organization_id: z.uuid().nullable(),
      verified: z.boolean(),
    }),
  ),
});
export const operatorStateSchema = z.object({
  enabled: z.boolean(),
  verifier_configured: z.boolean(),
  sites: z.array(
    z.object({
      id: z.uuid(),
      domain: z.string(),
      email: z.email(),
      company_name: z.string(),
      enabled: z.boolean(),
      organization_id: z.uuid().nullable(),
      verified_at: z.string().nullable(),
    }),
  ),
});
export function normalizeCompanyDomain(raw: string) {
  const u = new URL(raw.includes("://") ? raw : `https://${raw}`);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.search ||
    u.hash ||
    u.pathname !== "/"
  )
    throw Error("Use the company's root HTTPS domain without a path.");
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (
    !/^[a-z0-9]([a-z0-9.-]{0,250}[a-z0-9])?\.[a-z]{2,63}$/.test(host) ||
    host.includes("..")
  )
    throw Error("Use a public company domain.");
  return host;
}
