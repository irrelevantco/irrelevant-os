import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  blueprintSchema,
  defaultNavigation,
  goalsForPreset,
  PRESETS,
  identitySchema,
} from "../../src/lib/workspace/blueprint";
import { configuredNavigation } from "../../src/lib/workspace-navigation";
import { parseCreativeReference } from "../../src/lib/studio/references";
import { normalizeCompanyDomain } from "../../src/lib/admission/contracts";
import { hasSiteMetaProof, signSiteProof } from "../../src/lib/admission/proof";
import { extractBrandProfile } from "../../src/lib/workspace/brand-extract";
import { accentInk } from "../../src/lib/workspace/brand";
describe("company-specific setup", () => {
  for (const preset of Object.keys(PRESETS) as (keyof typeof PRESETS)[])
    it(`builds ${preset} without relabelling CRM records`, () => {
      const goals = goalsForPreset(preset),
        navigation = defaultNavigation(goals, preset);
      const parsed = blueprintSchema.parse({
        preset,
        industry: "general",
        goals,
        navigation,
        team_size: "solo",
        tips: true,
        identity: { website: "", socials: [], reviewed: false },
      });
      const tools = configuredNavigation(parsed.navigation).flatMap(
        (g) => g.items,
      );
      expect(tools.some((i) => i.id === "settings")).toBe(true);
      if (preset === "manufacturing") {
        expect(tools.some((i) => i.id === "production")).toBe(true);
        expect(tools.some((i) => i.id === "leads")).toBe(false);
      }
      if (preset === "staffing")
        expect(
          tools.filter((i) => ["applicants", "clients"].includes(i.id)),
        ).toHaveLength(2);
      if (preset === "service")
        expect(tools.some((i) => i.id === "jobs")).toBe(true);
    });
  it("retains recovery routes and one pinned copy of a renamed tool", () => {
    const n = defaultNavigation(["production"], "manufacturing");
    n.items = n.items.map((i) => ({
      ...i,
      visible: false,
      ...(i.id === "production"
        ? { visible: true, pinned: true, label: "Shop floor" }
        : {}),
    }));
    const groups = configuredNavigation(n);
    expect(groups[0].title).toBe("Pinned");
    const all = groups.flatMap((g) => g.items);
    expect(all.filter((i) => i.id === "production")).toHaveLength(1);
    expect(all.find((i) => i.id === "production")?.href).toBe(
      "/dashboard/operations?kind=production",
    );
    expect(
      all.filter((i) => ["settings", "workspace", "overview"].includes(i.id)),
    ).toHaveLength(3);
  });
  it("rejects role grants, scripts and credential URLs as identity", () => {
    expect(
      identitySchema.safeParse({
        website: "javascript:alert(1)",
        socials: [],
        reviewed: true,
      }).success,
    ).toBe(false);
    expect(
      identitySchema.safeParse({
        website: "https://user:secret@example.com",
        socials: [],
        reviewed: true,
      }).success,
    ).toBe(false);
  });
  it("requires distinct sections and stable tool IDs", () => {
    const sample = {
      preset: "agency",
      industry: "agency",
      goals: ["growth"],
      team_size: "solo",
      tips: true,
      identity: { website: "", socials: [], reviewed: false },
      navigation: defaultNavigation(["growth"], "agency"),
    };
    expect(
      blueprintSchema.safeParse({
        ...sample,
        navigation: {
          ...sample.navigation,
          items: [...sample.navigation.items, sample.navigation.items[0]],
        },
      }).success,
    ).toBe(false);
    expect(
      blueprintSchema.safeParse({
        ...sample,
        navigation: {
          ...sample.navigation,
          groups: sample.navigation.groups.map((g) => ({
            ...g,
            label: "Same",
          })),
        },
      }).success,
    ).toBe(false);
  });
});
describe("brand profile and verified admission", () => {
  it("normalizes root domains and rejects alternate schemes, credentials and paths", () => {
    expect(normalizeCompanyDomain("https://www.example.com/")).toBe(
      "example.com",
    );
    for (const s of [
      "http://example.com",
      "https://user:pw@example.com",
      "example.com/a",
      "localhost",
      "example.com:54321",
      "https://example.com?token=1",
    ])
      expect(() => normalizeCompanyDomain(s)).toThrow();
  });
  it("requires the verification tag in the website head, not page content", () => {
    const tag = '<meta name="irrelevant-os-verification" content="proof">';
    expect(
      hasSiteMetaProof(
        `<html><head>${tag}</head><body></body></html>`,
        "proof",
      ),
    ).toBe(true);
    expect(
      hasSiteMetaProof(
        `<html><head></head><body><article>${tag}</article></body></html>`,
        "proof",
      ),
    ).toBe(false);
    expect(
      hasSiteMetaProof(
        `<html><head>${tag}</head><body></body></html>`,
        "other",
      ),
    ).toBe(false);
  });
  it("binds signatures to account, site, challenge and expiry", () => {
    const key = "ab".repeat(32);
    const sig = signSiteProof("site", "challenge", "user", 123, key);
    for (const args of [
      ["other", "challenge", "user", 123],
      ["site", "changed", "user", 123],
      ["site", "challenge", "other", 123],
      ["site", "challenge", "user", 124],
    ] as const)
      expect(signSiteProof(args[0], args[1], args[2], args[3], key)).not.toBe(
        sig,
      );
    expect(() => signSiteProof("s", "c", "u", 1, "bad")).toThrow();
  });
  it("reads only bounded public metadata and selected social hosts", () => {
    const p = extractBrandProfile(
      '<title>Example Company</title><meta name="theme-color" content="#112233"><a href="https://instagram.com/example">Social</a><a href="https://instagram.com.evil.test/x">Bad</a>',
      "https://example.com",
    );
    expect(p.brand.accent).toBe("#112233");
    expect(p.socials).toEqual(["https://instagram.com/example"]);
    expect(accentInk("#FFFFFF")).toBe("#0D0F0E");
    expect(accentInk("#000000")).toBe("#FFFFFF");
    expect(accentInk("#767676")).toBe("#FFFFFF");
    expect(accentInk("#777777")).toBe("#000000");
  });
});
describe("private creative references", () => {
  it("applies only a supported ratio and treats claims as guidance", () => {
    const p = parseCreativeReference(
      JSON.stringify({
        schema_version: 2,
        profile_id: "long",
        canvas: { aspect_ratio: "16:9", fps: 30 },
        source_videos_scanned: 0,
      }),
    );
    expect(p.ratio).toBe("16:9");
    expect(p.summary).toContain("remain reference guidance");
    expect(() =>
      parseCreativeReference(
        '{"schema_version":2,"profile_id":"long","canvas":{"aspect_ratio":"remote"}}',
      ),
    ).toThrow();
  });
  it("rejects unsupported and oversized input without following file paths", () => {
    expect(() =>
      parseCreativeReference('{"command":"run arbitrary program"}'),
    ).toThrow();
    expect(() => parseCreativeReference(" ".repeat(131073))).toThrow();
    const p = parseCreativeReference(
      '{"clip_id":"reference","source_mp4_rel":"../../private.mp4"}',
    );
    expect(p.kind).toBe("clip");
    expect(
      parseCreativeReference('{"telemetry":{},"sheet_layout":{}}').kind,
    ).toBe("telemetry");
    expect(p.summary).toContain("no source video");
  });
});
