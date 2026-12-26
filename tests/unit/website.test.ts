import { it, expect } from "vitest";
import { fees, demoUpdate, intake, quote } from "../../src/lib/website/intake";
import { provisionInput } from "../../src/lib/neon/invite";
import claim from "../website/claim.json";
import { readFileSync } from "node:fs";
it("matches the public Muse recommendation boundaries", () => {
  expect(intake.parse(claim).recommendation).toEqual({
    tier: "launch",
    setup: 494,
    monthly: 247,
  });
  expect(quote({ structure: ["os"], process: "inperson" })).toEqual({
    tier: "transfer",
    setup: 1470,
    monthly: 247,
  });
  expect(quote({ structure: ["website", "os"], process: "ongoing" })).toEqual({
    tier: "operator",
    setup: 3580,
    monthly: 397,
  });
  expect(quote({ work: "multi", structure: ["website"] })).toEqual({
    tier: "launch",
    setup: 494,
    monthly: 247,
  });
});
it("rejects mismatched pricing, incomplete claims, trap fields and privileged plans", () => {
  for (const patch of [
    { answers: { structure: [] } },
    { answers: { ...claim.answers, structure: ["website", "website"] } },
    { recommendation: { ...claim.recommendation, monthly: 0 } },
    { fax: "bot" },
    { claim: "License request" },
    {
      claim: "License request",
      answers: { ...claim.answers, route: "license" },
    },
    { preferred: "   " },
    { contact: "bad" },
    { notes: "x".repeat(2001) },
    { plan: "license" },
  ])
    expect(intake.safeParse({ ...claim, ...patch }).success).toBe(false);
  expect(
    intake.safeParse({ ...claim, contact: "+1 (555) 010-1234" }).success,
  ).toBe(false);
  expect(
    provisionInput.safeParse({
      email: "test@example.test",
      company: "Example",
      plan: "license",
    }).success,
  ).toBe(false);
});
it("keeps the pricing gate and portal destination in the export", () => {
  const site = readFileSync("website/index.html", "utf8");
  expect(fees).toEqual({
    launch: [494, 247],
    transfer: [1470, 247],
    operator: [3580, 397],
  });
  expect(
    intake.parse({ ...claim, recommendation: undefined }).recommendation,
  ).toEqual(claim.recommendation);
  const profile = {
    workspace: "Example",
    modules: ["Schedule"],
    stage: "ranked",
  };
  expect(demoUpdate.safeParse({ profile }).success).toBe(false);
  expect(
    demoUpdate.safeParse({
      profile,
      completed: { schedule: true, followup: true, lead: true, draft: true },
    }).success,
  ).toBe(true);
  expect(site).not.toMatch(
    /data-tier="(portfolio|license)"|Tier [45]\b|License request/,
  );
  expect(site).not.toContain("$14,980+");
  expect(site).not.toContain("$997/mo+");
  expect(site).not.toMatch(/\$(500|750|250)\b/i);
  expect(site).toContain("__PORTAL__/portal");
  for (const price of [
    "$494",
    "$243",
    "$737",
    "$1,470",
    "$3,580",
    "$7,530",
    "$247/mo",
    "$397/mo",
    "$697/mo",
  ])
    expect(site).not.toContain(price);
});
it("ships local media and routes website sign-in and capture to the configured portal", () => {
  const html = readFileSync("website/index.html", "utf8");
  expect(html).not.toMatch(
    /framerusercontent|framer\.com|fonts\.googleapis|fonts\.gstatic/i,
  );
  expect(html).toContain("__PORTAL__/api/website/capture");
  const files = new Set(
    html.match(/assets\/(?:os|fonts)\/[\w.-]+\.(?:mp4|webp|woff2)/g),
  );
  expect(files.size).toBeGreaterThan(20);
  for (const file of files)
    expect(readFileSync("website/" + file).length).toBeGreaterThan(0);
});

it("requires a future Eastern time or Flexible for Spotlight", () => {
  for (const preferred of [
    "Tuesday after 2 PM",
    "02/30/2099 14:30 ET",
    "04/18/2000 14:30 ET",
    "12/31/2099",
    "12/31/2099 25:00 ET",
    "03/08/2099 02:30 ET",
  ])
    expect(intake.safeParse({ ...claim, preferred }).success).toBe(false);
  for (const preferred of [
    "Flexible",
    "12/31/2099 14:30 ET",
    "02/29/2096 00:00 ET",
  ])
    expect(intake.safeParse({ ...claim, preferred }).success).toBe(true);
  expect(
    intake.safeParse({ ...claim, claim: "Consult call", preferred: "" })
      .success,
  ).toBe(true);
});
