import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it, vi } from "vitest";
import {
  previewPath,
  previewWorkspace,
  previewOrigin,
} from "../../src/lib/neon/preview";
import {
  configured,
  matchesLedger,
  missingSettings,
} from "../../src/lib/neon/readiness";
import { supabaseConfig } from "../../src/lib/supabase/config";

const pr: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  RENDER: "true",
  IS_PULL_REQUEST: "true",
};
it("keeps an unprepared Render preview separate from hosted sign-in", () => {
  expect(previewWorkspace(pr)).toBe(true);
  expect(configured(pr)).toBe(false);
  expect(previewWorkspace({ ...pr, IS_PULL_REQUEST: "false" })).toBe(false);
  expect(previewWorkspace({ ...pr, IRRELEVANT_DESKTOP: "true" })).toBe(false);
  vi.stubEnv("RENDER", "true")
    .stubEnv("IS_PULL_REQUEST", "true")
    .stubEnv("SUPABASE_URL", "inherited")
    .stubEnv("SUPABASE_PUBLISHABLE_KEY", "inherited");
  try {
    expect(supabaseConfig()).toEqual({ url: undefined, key: undefined });
  } finally {
    vi.unstubAllEnvs();
  }
});
it("maps only implemented views and denies operator and legacy entry points", () => {
  for (const path of [
    "/login",
    "/setup",
    "/signup",
    "/dashboard",
    "/onboarding",
  ])
    expect(previewPath(path)).toBe("/portal");
  for (const view of [
    "playbook",
    "leads",
    "pipeline",
    "settings",
    "studio",
    "schedule",
    "connections",
  ])
    expect(previewPath("/dashboard/" + view)).toBe("/portal?view=" + view);
  for (const path of ["/operator", "/auth/callback", "/dashboard/leads/new"])
    expect(previewPath(path)).toBe("/portal?view=unavailable");
});
it("requires explicit isolated staging, an isolated portal and the exact PR origin", () => {
  const env = {
    ...pr,
    WEBSITE_STAGE: "preview",
    APP_URL: previewOrigin,
    NEON_DATABASE_URL: "fixture",
    NEON_AUTH_BASE_URL: "fixture",
    NEON_AUTH_COOKIE_SECRET: "x".repeat(32),
  };
  expect(configured(env)).toBe(true);
  expect(
    missingSettings({
      ...env,
      NEON_AUTH_COOKIE_SECRET: "short",
      APP_URL: undefined,
    }),
  ).toEqual(["APP_URL", "NEON_AUTH_COOKIE_SECRET"]);
  for (const patch of [
    { APP_URL: previewOrigin + "/" },
    { APP_URL: previewOrigin + ".invalid" },
    { WEBSITE_STAGE: undefined },
    { RENDER_EXTERNAL_URL: "https://elsewhere.invalid" },
    { SUPABASE_URL: "inherited" },
    { SUPABASE_PUBLISHABLE_KEY: "inherited" },
    { IS_PULL_REQUEST: "false" },
  ])
    expect(configured({ ...env, ...patch })).toBe(false);
});
it("requires every source migration digest and compat before authentication", () => {
  const rows = [
    "scripts/neon/compat.sql",
    ...readdirSync("supabase/migrations")
      .filter((f) => f.endsWith(".sql"))
      .map((f) => "supabase/migrations/" + f),
  ].map((file) => ({
    filename: file.split("/").pop()!,
    digest: createHash("sha256").update(readFileSync(file)).digest("hex"),
  }));
  expect(matchesLedger(rows.reverse())).toBe(true);
  expect(matchesLedger(rows.slice(1))).toBe(false);
  rows[0].digest = "changed";
  expect(matchesLedger(rows)).toBe(false);
});

it("returns absolute PR redirects without forwarding legacy sign-in parameters", async () => {
  const { NextRequest } = await import("next/server");
  const { proxy } = await import("../../src/proxy");
  vi.stubEnv("RENDER", "true")
    .stubEnv("IS_PULL_REQUEST", "true")
    .stubEnv("RENDER_EXTERNAL_URL", previewOrigin);
  try {
    for (const path of [
      "/login",
      "/operator",
      "/dashboard",
      "/dashboard/leads",
      "/dashboard/pipeline",
      "/dashboard/playbook",
    ]) {
      const response = await proxy(
        new NextRequest("http://localhost:3000" + path + "?next=ignored"),
      );
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(
        previewOrigin + previewPath(path),
      );
      expect(response.headers.get("Cache-Control")).toContain("no-store");
    }
  } finally {
    vi.unstubAllEnvs();
  }
});

it("keeps the rail complete without granting operator or Trash to members", async () => {
  const { access, views, availability } =
    await import("../../src/lib/neon/navigation");
  for (const v of [
    "command",
    "leads",
    "pipeline",
    "playbook",
    "studio",
    "company",
    "activity",
    "outreach",
    "settings",
    "schedule",
    "connections",
    "onboarding",
    "operator",
    "requests",
    "notifications",
    "workspace",
    "trash",
  ] as const) {
    expect(views).toContain(v);
    expect(access(v, true, true)).toBe(true);
  }
  expect(access("trash", false, true)).toBe(false);
  expect(access("operator", true, false)).toBe(false);
  expect(access("requests", false, true)).toBe(false);
  expect(availability("connections")).toBe("Pending");
  for (const v of views.filter((v) => availability(v) === "Pending")) {
    expect(access(v, true, false)).toBe(false);
    expect(access(v, false, true)).toBe(false);
  }
  expect(availability("schedule")).toBe("Preview");
  expect(previewPath("/dashboard/leads/trash")).toBe("/portal?view=trash");
});
it("places each workspace view once in stable rail groups", async () => {
  const { groups, views, access } =
    await import("../../src/lib/neon/navigation");
  expect(groups.flatMap(([, items]) => [...items]).sort()).toEqual(
    views.filter((v) => v !== "unavailable").sort(),
  );
  expect(groups[0][1]).toEqual(["playbook", "workflows", "replies"]);
  expect(groups[1][1]).toEqual(["command", "leads", "pipeline"]);
  expect(access("replies", false, false)).toBe(false);
});

it("uses the Eastern day through summer and winter UTC midnight", async () => {
  const { easternDay, easternClock } =
    await import("../../src/lib/neon/eastern");
  expect(easternDay(new Date("2026-07-01T03:59Z"))).toBe("2026-06-30");
  expect(easternDay(new Date("2026-07-01T04:00Z"))).toBe("2026-07-01");
  expect(easternDay(new Date("2026-12-23T04:59Z"))).toBe("2026-12-22");
  expect(easternDay(new Date("2026-12-23T05:00Z"))).toBe("2026-12-23");
  expect(easternClock("2026-12-22 00:10")).toBe("12:10 AM");
  expect(easternClock("2026-12-22 12:45")).toBe("12:45 PM");
  expect(easternClock("2026-12-22 16:15")).toBe("4:15 PM");
});

it("keeps unfinished links off both rails and limits the roadmap to operator owners", async () => {
  const { views, railVisible, availability, roadmapStatus } =
    await import("../../src/lib/neon/navigation");
  for (const v of views.filter((v) => availability(v) === "Pending")) {
    expect(railVisible(v, true, false)).toBe(false);
    expect(railVisible(v, true, true)).toBe(false);
    expect(roadmapStatus(v)).toBe("Planned");
  }
  expect(railVisible("roadmap", true, false)).toBe(false);
  expect(railVisible("roadmap", false, true)).toBe(false);
  expect(railVisible("roadmap", true, true)).toBe(true);
  expect(roadmapStatus("leads")).toBe("Available");
  expect(roadmapStatus("studio")).toBe("In progress");
});
