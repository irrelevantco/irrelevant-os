import { expect, it, vi } from "vitest";
import type postgres from "postgres";
import { access, railVisible } from "../../src/lib/neon/navigation";
import { deliveryWrite } from "../../src/lib/neon/delivery";
import { saveOrder } from "../../src/lib/neon/work-orders";

it("limits delivery administration and internal quotes to the founder", () => {
  for (const view of [
    "clients",
    "operator",
    "jobs",
    "production",
    "offer",
    "roadmap",
  ] as const) {
    expect(railVisible(view, true, true)).toBe(true);
    expect(access(view, true, false)).toBe(false);
    expect(access(view, false, true)).toBe(false);
  }
  for (const view of ["files", "requests", "notifications"] as const) {
    expect(railVisible(view, true, false)).toBe(true);
    expect(access(view, false, false)).toBe(false);
  }
});

it("rejects forged workspace, file and work order submissions before issuing queries", async () => {
  const query = vi.fn();
  const tx = query as unknown as postgres.TransactionSql;
  const client = { id: crypto.randomUUID(), role: "owner", operator: false };
  const form = new FormData();
  form.set("event", crypto.randomUUID());
  form.set("org", crypto.randomUUID());
  form.set("body", "Change the homepage");
  form.set("action", "request");
  await expect(deliveryWrite(tx, client, form)).rejects.toThrow();
  form.set("org", client.id);
  form.set("action", "file");
  form.set("url", "https://example.invalid/");
  await expect(deliveryWrite(tx, client, form)).rejects.toThrow();
  for (const url of [
    "javascript:alert(1)",
    "https://name@example.invalid/",
    "http://example.invalid/",
  ]) {
    form.set("url", url);
    await expect(
      deliveryWrite(tx, { ...client, operator: true }, form),
    ).rejects.toThrow();
  }
  await expect(saveOrder(tx, client, form)).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();
});
