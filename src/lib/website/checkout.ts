import { previewOrigin } from "../neon/preview";
import { fees, filmAddon } from "./intake";

function sandboxSeller() {
  if (process.env.IS_PULL_REQUEST !== "true") return null;
  // Temporary spelling on PR #7 only. Remove once the Render key is renamed.
  const seller = (
    process.env.PAYPAL_SANDBOX_BUSINESS ??
    (process.env.RENDER_EXTERNAL_URL === previewOrigin
      ? process.env.PAYAL_SANDBOX_BUSINESS
      : undefined)
  )?.trim();
  return seller && /^(?:[A-Z0-9]{13}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(seller)
    ? seller
    : null;
}

export function sandboxConfigured() {
  return sandboxSeller() !== null;
}

// Hosted Payments Standard. Preview can only open a sandbox review.
// Never treat a browser return, test purchase or copied invoice as settlement.
export function sandboxCheckout(
  id: string,
  selection: string | undefined,
  film: boolean,
) {
  const business = sandboxSeller() ?? "";
  if (!business || !selection || !Object.hasOwn(fees, selection)) return null;
  const tier = selection as keyof typeof fees;
  const amount = fees[tier][0] + (tier === "launch" && film ? filmAddon : 0);
  const reference =
    "IR-" +
    id.replaceAll("-", "").slice(0, 16).toUpperCase() +
    "-" +
    tier +
    (tier === "launch" && film ? "-film" : "");
  function link(test: boolean) {
    const url = new URL("https://www.sandbox.paypal.com/cgi-bin/webscr");
    url.search = new URLSearchParams({
      cmd: "_xclick",
      business,
      currency_code: "USD",
      amount: (test ? 1 : amount).toFixed(2),
      item_name: test
        ? "iRRELEVANT CO. checkout test"
        : "iRRELEVANT CO. setup · " +
          tier +
          (tier === "launch" && film ? " + Film" : ""),
      item_number: reference + (test ? "-TEST" : ""),
      no_shipping: "1",
      no_note: "1",
    }).toString();
    return url.href;
  }
  return { reference, setup: link(false), test: link(true) };
}
