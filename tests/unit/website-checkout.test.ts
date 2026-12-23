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

it("reports sandbox availability only for a valid preview seller", () => {
  vi.stubEnv("IS_PULL_REQUEST", "true");
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "invalid");
  expect(sandboxConfigured()).toBe(false);
  vi.stubEnv("PAYPAL_SANDBOX_BUSINESS", "merchant@example.test");
  expect(sandboxConfigured()).toBe(true);
  vi.stubEnv("IS_PULL_REQUEST", "false");
  expect(sandboxConfigured()).toBe(false);
});
