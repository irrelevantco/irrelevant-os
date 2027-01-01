import { sandboxConfigured } from "./checkout";
import { rinsePrice } from "./intake";

const base = "https://api-m.sandbox.paypal.com";
export function rinseAvailable() {
  return !!(
    sandboxConfigured() &&
    process.env.PAYPAL_SANDBOX_ID &&
    process.env.PAYPAL_SANDBOX_SECRET
  );
}

// Orders are created and looked up by the server. Never accept a browser's
// order number, approval flag, return URL or amount as proof of purchase.
export async function rinseOrder(
  id: string,
  order: string | undefined,
  confirm: boolean,
) {
  if (!rinseAvailable() || (confirm && !order)) throw Error("Unavailable");
  const seller = process.env.PAYPAL_SANDBOX_BUSINESS!.trim();
  const payee = seller.includes("@") ? "email_address" : "merchant_id";
  const secret =
    process.env.PAYPAL_SANDBOX_ID + ":" + process.env.PAYPAL_SANDBOX_SECRET;
  const auth = await fetch(base + "/v1/oauth2/token", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Basic " + Buffer.from(secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(4000),
  });
  if (!auth.ok) throw Error("Unavailable");
  const token = (await auth.json()).access_token;
  const api = async (path: string, body?: object) => {
    const res = await fetch(base + "/v2/checkout/orders" + path, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "PayPal-Request-Id": (path ? "capture-" : "create-") + id,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw Error("Order unavailable");
    return res.json();
  };
  const amount = { currency_code: "USD", value: rinsePrice.toFixed(2) };
  if (!order) {
    const back = new URL(
      "/spotlight/index.html#rinse-return",
      process.env.WEBSITE_ORIGIN,
    ).href;
    const created = await api("", {
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: id,
          description: "iRRELEVANT CO. Rinse only",
          amount,
          payee: { [payee]: seller },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            return_url: back,
            cancel_url: back,
            user_action: "CONTINUE",
          },
        },
      },
    });
    order = created.id;
  }
  if (!order || !/^[A-Z0-9]{10,32}$/.test(order)) throw Error("Invalid order");
  if (!confirm)
    return {
      order,
      url: "https://www.sandbox.paypal.com/checkoutnow?token=" + order,
    };
  const path = "/" + order;
  let result = await api(path);
  const matches = (data: typeof result) => {
    const unit = data.purchase_units?.[0];
    return (
      data.id === order &&
      data.purchase_units?.length === 1 &&
      unit?.custom_id === id &&
      unit.payee?.[payee]?.toLowerCase() === seller.toLowerCase() &&
      unit.amount?.currency_code === amount.currency_code &&
      unit.amount?.value === amount.value
    );
  };
  if (result.status === "APPROVED" && matches(result)) {
    await api(path + "/capture", {});
    result = await api(path);
  }
  const unit = result.purchase_units?.[0],
    payments = unit?.payments?.captures,
    payment = payments?.[0];
  const paid =
    matches(result) &&
    result.status === "COMPLETED" &&
    payments?.length === 1 &&
    payment?.status === "COMPLETED" &&
    payment.amount?.currency_code === "USD" &&
    payment.amount.value === amount.value &&
    !!payment.id;
  return { order, paid };
}
