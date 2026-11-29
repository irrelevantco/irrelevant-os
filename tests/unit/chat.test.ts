import { describe, it, expect } from "vitest";
import {
  actionHref,
  boundedCost,
  chatBodySchema,
  proposalSchema,
} from "../../src/lib/chat/contracts";
import { relevantMemories } from "../../src/lib/chat/knowledge";
import { readAgentStream } from "../../src/lib/chat/stream";
import { readChatJSON } from "../../src/lib/chat/http";
const uuid = "02d55fab-0039-4933-b113-4f99ed80708c";
describe("agent boundaries", () => {
  it("accepts bounded chat turns and rejects client-supplied tenant authority", () => {
    expect(
      chatBodySchema.parse({
        request_id: uuid,
        thread_id: null,
        text: "  Snapshot  ",
      }).text,
    ).toBe("Snapshot");
    expect(
      chatBodySchema.safeParse({
        request_id: uuid,
        thread_id: null,
        text: "Hi",
        organization_id: uuid,
      }).success,
    ).toBe(false);
    expect(
      chatBodySchema.safeParse({
        request_id: uuid,
        thread_id: null,
        text: "x".repeat(4097),
      }).success,
    ).toBe(false);
  });
  it("offers preparation and existing review routes, never sending or billing tools", () => {
    for (const kind of [
      "send_email",
      "approve_campaign",
      "charge",
      "execute_sql",
      "hire_employee",
      "publish",
    ])
      expect(proposalSchema.safeParse({ kind, lead_id: uuid }).success).toBe(
        false,
      );
    expect(actionHref({ kind: "email", lead_id: uuid })).toBe(
      `/dashboard/outreach/${uuid}`,
    );
    expect(actionHref({ kind: "research_plan", lead_id: uuid })).toBeNull();
  });
  it("requires explicit server pricing, daily limits and credentials before paid chat", () => {
    expect(() => boundedCost("Hi", {})).toThrow(/explicit server model/);
    const env = {
      OPENAI_API_KEY: "synthetic-fixture",
      AI_CHAT_OPENAI_MODEL: "synthetic-model",
      AI_INPUT_USD_PER_MILLION: "1",
      AI_OUTPUT_USD_PER_MILLION: "2",
      AI_MAX_CALL_USD: ".2",
      AI_CHAT_DAILY_USD_CAP: ".5",
    };
    expect(boundedCost("Hi", env).reserve).toBeGreaterThan(0);
    expect(boundedCost("💚", env).reserve).toBeGreaterThan(
      boundedCost("x", env).reserve,
    );
    expect(() => boundedCost("x".repeat(100000), env)).toThrow(/exceeds/);
    expect(() =>
      boundedCost("Hi", { ...env, AI_CHAT_DAILY_USD_CAP: "Infinity" }),
    ).toThrow();
  });
  it("retrieves a bounded set of explicit memories by relevance without mutating source notes", () => {
    const source = [
      { body: "Prefer Tuesday calls" },
      { body: "Use concise introductions" },
      ...Array.from({ length: 20 }, (_, i) => ({ body: `Unrelated ${i}` })),
    ];
    const result = relevantMemories(source, "Write a concise introduction");
    expect(result[0].body).toBe("Use concise introductions");
    expect(result).toHaveLength(4);
    expect(source).toHaveLength(22);
  });
  it("decodes fragmented UTF-8 and CRLF SSE frames without losing emoji or actions", async () => {
    const bytes = new TextEncoder().encode(
      'event: delta\r\ndata: {"text":"Hi 💚"}\r\n\r\nevent: done\ndata: {"status":"complete"}\n\n',
    );
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (const byte of bytes) c.enqueue(new Uint8Array([byte]));
        c.close();
      },
    });
    const out: unknown[] = [];
    await readAgentStream(stream, (event, data) => out.push({ event, data }));
    expect(out).toEqual([
      { event: "delta", data: { text: "Hi 💚" } },
      { event: "done", data: { status: "complete" } },
    ]);
  });
  it("bounds request bodies before JSON parsing and rejects malformed content", async () => {
    await expect(
      readChatJSON(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: "Hi" }),
        }),
      ),
    ).resolves.toEqual({ text: "Hi" });
    await expect(
      readChatJSON(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: '{"text":"' + "x".repeat(40000) + '"}',
        }),
      ),
    ).rejects.toThrow(/too large/);
  });
});
