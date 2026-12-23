import { afterEach, expect, it, vi } from "vitest";
import { sandboxCheckout } from "../../src/lib/website/checkout";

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
  const { setup, test, reference } = sandboxCheckout("id", "launch", true)!;
  for (const [href, amount, ref] of [
    [setup, "737.00", reference],
    [test, "1.00", reference + "-TEST"],
  ]) {
    const u = new URL(href);
    expect(u.origin).toBe("https://www.sandbox.paypal.com");
    expect(u.searchParams.get("currency_code")).toBe("USD");
    expect(u.searchParams.get("amount")).toBe(amount);
    expect(u.searchParams.get("item_number")).toBe(ref);
    expect(u.searchParams.get("business")).toBe("merchant@example.test");
  }
});

it("accepts the existing seller key only on PR 7 and prefers the canonical name", () => {
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", undefined);
  vi.stubEnv("PAYAL_SANDBOX_BUSINESS", "alias@example.test");
  vi.stubEnv("RENDER_EXTERNAL_URL", "https://other.example.test");
  const checkout = () => sandboxCheckout("id", "launch", false);
  expect(checkout()).toBeNull();
  vi.stubEnv(
    "RENDER_EXTERNAL_URL",
    "https://irrelevant-os-personal-pr-7.onrender.com",
  );
  expect(new URL(checkout()!.test).searchParams.get("business")).toBe(
    "alias@example.test",
  );
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "preferred@example.test");
  expect(new URL(checkout()!.setup).searchParams.get("business")).toBe(
    "preferred@example.test",
  );
  vi.stubEnv("IS_PULL_REQUEST", "false");
  expect(checkout()).toBeNull();
});
