import "server-only";
import { Resolver } from "node:dns/promises";
import { createHmac } from "node:crypto";
import { load } from "cheerio";
import { websiteReader } from "../engine/public-web";
export function hasSiteMetaProof(html: string, challenge: string) {
  const $ = load(html);
  return $("head meta[name='irrelevant-os-verification']")
    .toArray()
    .some((el) => $(el).attr("content") === challenge);
}
export async function checkSiteProof(
  domain: string,
  challenge: string,
  method: "dns" | "meta",
) {
  if (method === "dns") {
    const resolver = new Resolver({ timeout: 2500, tries: 2 });
    const records = await resolver.resolveTxt(`_irrelevant-os.${domain}`);
    if (!records.some((r) => r.join("") === `irrelevant-os=${challenge}`))
      throw Error(
        "The DNS verification record is not visible yet. Check the value and try again after DNS updates.",
      );
  } else {
    const read = await websiteReader(`https://${domain}/`);
    const page = await read(`https://${domain}/`);
    if (!hasSiteMetaProof(page.body, challenge))
      throw Error(
        "The verification meta tag was not found in the public homepage HTML. Publish the head tag, then try again.",
      );
  }
}
export function signSiteProof(
  siteId: string,
  challenge: string,
  userId: string,
  expires: number,
  key: string,
) {
  if (!/^[a-f0-9]{64}$/.test(key))
    throw Error(
      "The operator must configure the website verification service first.",
    );
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(`${siteId}|${challenge}|${userId}|${expires}`)
    .digest("hex");
}
