import { describe, it, expect } from "vitest";
import {
  desktopConnectionFile,
  desktopConnectionSchema,
} from "../../src/lib/desktop-connection";
import { MEMORY_PRESETS } from "../../src/lib/chat/memory-presets";
import { relevantMemories } from "../../src/lib/chat/knowledge";

describe("portable PC connection", () => {
  const key = "sb_publishable_synthetic_public_key_only";
  it("exports only public connection data and the signed-in operator", () => {
    expect(
      desktopConnectionFile(
        "https://synthetic.supabase.co",
        key,
        "owner@example.test",
      ),
    ).toEqual({
      format: "irrelevant-desktop-connection",
      version: 1,
      connection: {
        mode: "bundled",
        supabaseUrl: "https://synthetic.supabase.co",
        publishableKey: key,
        operatorEmail: "owner@example.test",
      },
    });
  });
  it("refuses privileged keys, URL credentials, extra fields and insecure remote databases", () => {
    const valid = {
      mode: "bundled",
      supabaseUrl: "https://synthetic.supabase.co",
      publishableKey: key,
      operatorEmail: "owner@example.test",
    };
    for (const change of [
      { publishableKey: "sb_secret_do_not_export_this" },
      { supabaseUrl: "https://user:password@synthetic.supabase.co" },
      { supabaseUrl: "http://remote.example.test" },
      { session: "never-export" },
      { operatorEmail: "invalid" },
    ])
      expect(
        desktopConnectionSchema.safeParse({ ...valid, ...change }).success,
      ).toBe(false);
  });
});
describe("company memory", () => {
  it("keeps starters within storage limits", () => {
    for (const preset of MEMORY_PRESETS)
      expect(preset.body.length).toBeLessThanOrEqual(1000);
  });
  it("keeps the latest company direction in context despite more relevant competing notes", () => {
    const direction = { body: MEMORY_PRESETS[0].body };
    const recent = Array.from({ length: 8 }, (_, i) => ({
      body: `Research next prospect ${i}`,
    }));
    const result = relevantMemories(
      [...recent, direction, { body: "Company direction: older note" }],
      "Research next prospect",
    );
    expect(result).toHaveLength(4);
    expect(result[0]).toBe(direction);
    expect(result.slice(1)).toEqual(recent.slice(0, 3));
  });
});
