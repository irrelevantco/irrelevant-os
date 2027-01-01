import { afterEach, expect, it, vi } from "vitest";
import {
  sandboxCheckout,
  sandboxConfigured,
} from "../../src/lib/website/checkout";

afterEach(() => vi.unstubAllEnvs());

it("keeps checkout off outside a configured preview and without a tier", () => {
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "");
  expect(sandboxCheckout("id", "launch", false)).toBeNull();
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "merchant@example.test");
  expect(sandboxCheckout("id", undefined, false)).toBeNull();
  expect(sandboxCheckout("id", "license", false)).toBeNull();
  vi.stubEnv("IS_PULL_REQUEST", "false");
  expect(sandboxCheckout("id", "launch", false)).toBeNull();
});

it("keeps the test away from the setup amount and uses a separate reference", () => {
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "merchant@example.test");
  expect(sandboxCheckout("id", "launch", true)).toBeNull();
  for (const [key, verified, expected] of [
    ["operator", false, "3580.00"],
    ["transfer", false, "1470.00"],
    ["transfer", true, "1227.00"],
    ["operator", true, "3337.00"],
  ] as const) {
    const { setup, test, reference } = sandboxCheckout("id", key, verified)!;
    for (const [href, amount, ref] of [
      [setup, expected, reference],
      [test, "1.00", reference + "-TEST"],
    ]) {
      const u = new URL(href);
      expect(u.origin).toBe("https://www.sandbox.paypal.com");
      expect(u.searchParams.get("currency_code")).toBe("USD");
      expect(u.searchParams.get("amount")).toBe(amount);
      expect(u.searchParams.get("item_number")).toBe(ref);
      expect(u.searchParams.get("business")).toBe("merchant@example.test");
    }
  }
});

it("reports sandbox availability only for a valid preview seller", () => {
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "invalid");
  expect(sandboxConfigured()).toBe(false);
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "merchant@example.test");
  expect(sandboxConfigured()).toBe(true);
  vi.stubEnv("IS_PULL_REQUEST", "false");
  expect(sandboxConfigured()).toBe(false);
});

it("only grants Rinse credit for the separate, matching, completed sandbox purchase", async () => {
  const { rinseOrder } = await import("../../src/lib/website/rinse");
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "merchant@example.test");
  vi.stubEnv("PAYPAL_SANDBOX_ID", "sandbox");
  vi.stubEnv("PAYPAL_SANDBOX_SECRET", "test");
  vi.stubEnv("WEBSITE_ORIGIN", "https://preview.example.test");
  const order = "TESTORDER1234",
    id = "capture-one";
  const amount = { currency_code: "USD", value: "49.00" };
  const payment = {
    id: "transaction",
    status: "COMPLETED",
    amount: { ...amount },
  };
  const unit = {
    custom_id: id,
    payee: { email_address: "merchant@example.test" },
    amount,
    payments: { captures: [payment] },
  };
  const result = { id: order, status: "APPROVED", purchase_units: [unit] };
  const api = vi.fn(async (url: string, options: RequestInit) => {
    expect(new URL(url).origin).toBe("https://api-m.sandbox.paypal.com");
    if (url.endsWith("/token")) return Response.json({ access_token: "local" });
    if (url.endsWith("/orders")) {
      const body = JSON.parse(String(options.body));
      expect(body.purchase_units).toEqual([
        {
          custom_id: id,
          description: "iRRELEVANT CO. Rinse only",
          amount,
          payee: unit.payee,
        },
      ]);
      return Response.json({ id: order });
    }
    if (url.endsWith("/capture")) result.status = "COMPLETED";
    return Response.json(result);
  });
  vi.stubGlobal("fetch", api);
  try {
    await expect(rinseOrder(id, undefined, true)).rejects.toThrow();
    expect((await rinseOrder(id, undefined, false)).url).toBe(
      "https://www.sandbox.paypal.com/checkoutnow?token=" + order,
    );
    expect((await rinseOrder("other", order, true)).paid).toBe(false);
    expect(result.status).toBe("APPROVED");
    expect((await rinseOrder(id, order, true)).paid).toBe(true);
    payment.amount.value = "1.00";
    expect((await rinseOrder(id, order, true)).paid).toBe(false);
    payment.amount.value = "49.00";
    payment.status = "PENDING";
    expect((await rinseOrder(id, order, true)).paid).toBe(false);
    payment.status = "COMPLETED";
    unit.payee.email_address = "other@example.test";
    expect((await rinseOrder(id, order, true)).paid).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
