import { expect, it } from "vitest";
import {
  previewOnly,
  connection,
  migrationConnection,
} from "../../src/lib/neon/database";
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

it("requires distinct direct migration and pooled runtime targets on neondb", () => {
  const env = {
    NODE_ENV: "test",
    WEBSITE_STAGE: "preview",
  } as NodeJS.ProcessEnv;
  const target = (pool: boolean) => {
    const url = new URL(
      "postgresql://ep-test" +
        (pool ? "-pooler" : "") +
        ".us-east-1.aws.neon.tech/neondb",
    );
    url.username = crypto.randomUUID();
    url.password = crypto.randomUUID();
    return url.href;
  };
  const runtime = { ...env, NEON_DATABASE_URL: target(true) };
  const migration = { ...env, NEON_DIRECT_DATABASE_URL: target(false) };
  expect(new URL(connection(runtime)).pathname).toBe("/neondb");
  expect(new URL(migrationConnection(migration)).pathname).toBe("/neondb");
  expect(() => migrationConnection(runtime)).toThrow(
    "NEON_DIRECT_DATABASE_URL is required",
  );
  expect(() => connection(migration)).toThrow("NEON_DATABASE_URL is required");
  const both = { ...runtime, ...migration };
  expect(connection(both) === runtime.NEON_DATABASE_URL).toBe(true);
  expect(migrationConnection(both) === migration.NEON_DIRECT_DATABASE_URL).toBe(
    true,
  );
  expect(() =>
    migrationConnection({ ...both, NEON_DIRECT_DATABASE_URL: target(true) }),
  ).toThrow("unpooled");
  expect(() =>
    connection({ ...both, NEON_DATABASE_URL: target(false) }),
  ).toThrow("pooled");
  for (const value of [
    target(false).replace("/neondb", "/other"),
    "invalid",
    target(false).replace(".tech/", ".tech.invalid/"),
  ]) {
    expect(() =>
      migrationConnection({ ...both, NEON_DIRECT_DATABASE_URL: value }),
    ).toThrow("must target neondb");
  }
  expect(() =>
    migrationConnection({ ...both, WEBSITE_STAGE: "production" }),
  ).toThrow("preview");
});
