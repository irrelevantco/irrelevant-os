import { fees, rinseDiscount } from "./intake";

function sandboxSeller() {
  if (process.env.IS_PULL_REQUEST !== "true") return null;
  const seller = process.env.PAYPAL_SANDBOX_BUSINESS?.trim();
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
  verifiedRinse: boolean,
) {
  const business = sandboxSeller() ?? "";
  if (!business || !selection || !Object.hasOwn(fees, selection)) return null;
  const tier = selection as keyof typeof fees;
  if (tier === "launch") return null;
  const amount = fees[tier][0] - (verifiedRinse ? rinseDiscount : 0);
  const reference =
    "IR-" +
    id.replaceAll("-", "").slice(0, 16).toUpperCase() +
    "-" +
    tier +
    (verifiedRinse ? "-rinse-credit" : "");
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
          (verifiedRinse ? " · Rinse credit" : ""),
      item_number: reference + (test ? "-TEST" : ""),
      no_shipping: "1",
      no_note: "1",
    }).toString();
    return url.href;
  }
  return { reference, setup: link(false), test: link(true) };
}
