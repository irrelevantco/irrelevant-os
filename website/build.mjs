import { readFileSync, writeFileSync, cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const portal = new URL(process.env.PORTAL_ORIGIN);
if (
  portal.origin !== process.env.PORTAL_ORIGIN ||
  (portal.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(portal.hostname))
)
  throw Error("Set PORTAL_ORIGIN to an HTTPS origin");
let payment = "";
if (process.env.PAYPAL_INVOICE_URL) {
  const url = new URL(process.env.PAYPAL_INVOICE_URL);
  if (
    url.protocol !== "https:" ||
    !["paypal.me", "www.paypal.com", "www.sandbox.paypal.com"].includes(
      url.host,
    ) ||
    url.username ||
    url.password
  )
    throw Error("Check PAYPAL_INVOICE_URL");
  payment =
    '<a class="wide-cta" target="_blank" rel="noopener noreferrer" href="' +
    url.href.replaceAll("&", "&amp;") +
    '">Open PayPal ↗</a>';
}
const html = readFileSync("index.html", "utf8")
  .replaceAll("__PORTAL__", portal.origin)
  .replace("__PAYPAL_LINK__", () => payment);
for (const [, script] of html.matchAll(/<script>(.*?)<\/script>/gs))
  new Function(script);
mkdirSync("dist", { recursive: true });
cpSync("assets", "dist/assets", { recursive: true });
writeFileSync("dist/index.html", html);
