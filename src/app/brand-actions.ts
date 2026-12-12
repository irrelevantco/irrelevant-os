"use server";
import { requireContext } from "@/lib/context";
import { websiteReader } from "@/lib/engine/public-web";
import { normalizeCompanyDomain } from "@/lib/admission/contracts";
import { extractBrandProfile } from "@/lib/workspace/brand-extract";
const recent = new Map<string, number>();
export async function previewCompanyBrand(raw: string) {
  const { user, organization, role } = await requireContext();
  if (role !== "owner") throw Error("Workspace owner access required.");
  const key = `${user.id}:${organization.id}`;
  if (Date.now() - (recent.get(key) ?? 0) < 60000)
    throw Error(
      "Wait a minute before reading the website again. You can edit the profile manually.",
    );
  const domain = normalizeCompanyDomain(raw);
  if (recent.size >= 1000) recent.clear();
  recent.set(key, Date.now());
  const url = `https://${domain}/`;
  const read = await websiteReader(url);
  const page = await read(url);
  return extractBrandProfile(page.body, page.url);
}
