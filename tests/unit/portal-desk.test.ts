import { expect, it, vi } from "vitest";
import type postgres from "postgres";
import { deskChange, saveDesk } from "../../src/lib/neon/desk";
it("does not expose sending, automatic approval, or unconfirmed bookings", () => {
  const base = { id: crypto.randomUUID(), revision: "1" };
  for (const task of [
    "send",
    "approve",
    "sync",
    "reserve",
    "cancel",
    "meeting",
  ])
    expect(deskChange.safeParse({ ...base, task }).success).toBe(false);
  expect(
    deskChange.safeParse({
      ...base,
      task: "review",
      version: 1,
      pillar: "Digital Presence",
      source: "javascript:alert(1)",
      observation: "",
      recommendation: "",
    }).success,
  ).toBe(false);
});
it("denies member writes and client offers before a database call", async () => {
  const db = vi.fn(),
    tx = db as unknown as postgres.TransactionSql;
  const data = new FormData(),
    id = crypto.randomUUID();
  for (const [k, v] of Object.entries({
    task: "offer",
    client: id,
    tier: "operator",
    note: "",
  }))
    data.set(k, v);
  for (const role of ["member", "owner"])
    await expect(
      saveDesk(tx, { role, id, operator: false }, data),
    ).rejects.toThrow();
  expect(db).not.toHaveBeenCalled();
});
