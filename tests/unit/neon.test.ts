import { expect, it } from "vitest";
import { previewOnly, connection } from "../../src/lib/neon/database";
import { provisionInput } from "../../src/lib/neon/invite";
it("isolates Neon from desktop, production, and Supabase", () => {
  const env = {
    NODE_ENV: "test",
    WEBSITE_STAGE: "preview",
    RENDER: "true",
    IS_PULL_REQUEST: "true",
  } as NodeJS.ProcessEnv;
  expect(previewOnly(env)).toBe(true);
  for (const patch of [
    { IRRELEVANT_DESKTOP: "true" },
    { WEBSITE_STAGE: "production" },
    { IS_PULL_REQUEST: "false" },
    { SUPABASE_URL: "configured" },
    { NEXT_PUBLIC_SUPABASE_URL: "configured" },
  ]) {
    expect(previewOnly({ ...env, ...patch })).toBe(false);
  }
  expect(() => connection(env)).toThrow();
});
it("reserves gated licenses and normalizes the invited address", () => {
  const input = {
    email: "IR-Smoke@example.test",
    company: "Synthetic",
    plan: "demo",
  };
  expect(provisionInput.parse(input).email).toBe("ir-smoke@example.test");
  expect(provisionInput.safeParse({ ...input, plan: "license" }).success).toBe(
    false,
  );
});
