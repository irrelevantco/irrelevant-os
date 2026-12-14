import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { SignJWT } from "jose";
import { assertLocalTestEnvironment } from "../integration/local-guard";
import { randomToken, tokenHash } from "../../src/lib/models/links";
const { url, key } = assertLocalTestEnvironment();
test("cross-device email confirmation resumes the bound connection; phone approval and sessions are usable", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  const run = randomUUID().slice(0, 8),
    email = `signin-ui-${run}@example.test`,
    password = `Synthetic-${randomUUID()}!`,
    db = createClient(url, key, { auth: { persistSession: false } });
  expect((await db.auth.signUp({ email, password })).error).toBeNull();
  const org = (
    await db.rpc("create_organization", {
      organization_name: `Connection UI ${run}`,
    })
  ).data!;
  const token = randomToken();
  expect(
    (
      await db.rpc("connection_link_control", {
        org,
        payload: {
          op: "create",
          provider_kind: "openai",
          token_hash: tokenHash(token),
        },
      })
    ).error,
  ).toBeNull();
  await page.goto(`/connect/${token}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Magic Link" }).click();
  await expect(
    page.getByRole("button", { name: "Email me a sign-in link" }),
  ).toBeVisible();
  // Generate a local test token without sending email. It is minted in this test
  // process, then opened in a fresh browser: no initiating-browser PKCE cookie.
  const secret = readFileSync("work/stack.env", "utf8")
      .split("\n")
      .find((l) => l.startsWith("JWT_SECRET="))!
      .slice("JWT_SECRET=".length),
    adminToken = await new SignJWT({ role: "service_role" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("supabase")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode(secret));
  const admin = createClient(url, adminToken, {
      auth: { persistSession: false },
    }),
    generated = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
  expect(generated.error).toBeNull();
  const hash = generated.data.properties!.hashed_token;
  await page.goto(
    `/auth/confirm?token_hash=${hash}&next=${encodeURIComponent(`/connect/${token}`)}`,
  );
  await expect(
    page.getByRole("button", { name: "Sign in & continue" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign in & continue" }).click();
  await expect(page).toHaveURL(new RegExp(`/connect/${token}`));
  await expect(
    page.getByRole("heading", { name: "Connect openai." }),
  ).toBeVisible();
  await expect(
    page.getByText(`Organization: Connection UI ${run}`, { exact: true }),
  ).toBeVisible();
  const approve = page.getByRole("button", { name: "Approve & continue" });
  expect((await approve.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await approve.click();
  await expect(page).toHaveURL(/\/dashboard\/agents/);
  await page.goto("/dashboard/settings");
  await expect(
    page.getByRole("heading", { name: "Signed-in devices" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Revoke this session" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("sessions.png"),
    fullPage: true,
  });
  // The original confirmation token and provider link cannot be reused.
  const probe = await db.rpc("connection_link_control", {
    org,
    payload: { op: "approve", token_hash: tokenHash(token) },
  });
  expect((probe.data as { error?: string }).error).toBeTruthy();
  expect(
    (
      await createClient(url, key, {
        auth: { persistSession: false },
      }).auth.verifyOtp({ token_hash: hash, type: "email" })
    ).error,
  ).toBeTruthy();
});
test("password sign-in keeps the connection destination", async ({ page }) => {
  const run = randomUUID().slice(0, 8),
    email = `resume-${run}@example.test`,
    password = `Synthetic-${randomUUID()}!`,
    db = createClient(url, key, { auth: { persistSession: false } });
  await db.auth.signUp({ email, password });
  const org = (
      await db.rpc("create_organization", {
        organization_name: `Resume ${run}`,
      })
    ).data!,
    token = randomToken();
  await db.rpc("connection_link_control", {
    org,
    payload: {
      op: "create",
      provider_kind: "gemini",
      token_hash: tokenHash(token),
    },
  });
  await page.goto(`/connect/${token}`);
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Enter your workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Connect gemini." }),
  ).toBeVisible();
});
