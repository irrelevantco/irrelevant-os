import { easternDay } from "../../src/lib/neon/eastern";
import { websiteRPC } from "../../src/lib/website/rpc";
import claim from "../website/claim.json";
import { it, expect, vi } from "vitest";
import {
  readWorkspace,
  writeWorkspace,
  saveDelivery,
  saveWorkOrder,
  filters,
} from "../../src/lib/neon/workspace";
import { database } from "../../src/lib/neon/database";
import { invite, redeem, transferStatus } from "../../src/lib/neon/invite";
import { matchesLedger } from "../../src/lib/neon/readiness";
vi.mock("server-only", () => ({}));
vi.mock("../../src/lib/neon/database", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../src/lib/neon/database")>();
  const pg = (await import("postgres")).default;
  const host = process.env.TEST_PG_SOCKET;
  if (!host)
    return {
      ...original,
      database: () => {
        throw Error("Socket required");
      },
    };
  if (!host.startsWith("/") || host.includes(","))
    throw Error("Disposable Unix socket required");
  const db = pg({
    host,
    database: "postgres",
    username: "postgres",
    port: 5432,
    onnotice: () => {},
  });
  return { ...original, database: () => db };
});
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "local" }) }),
}));
vi.mock("../../src/lib/neon/callback", () => ({
  verifiedUser: async () => user,
}));
vi.mock("../../src/lib/neon/readiness", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ready: async () => true,
}));
let user = { email: "", id: "", emailVerified: true };
function identity() {
  user = {
    id: crypto.randomUUID(),
    email: crypto.randomUUID() + "@example.invalid",
    emailVerified: true,
  };
  vi.stubEnv("WEBSITE_TEST_RECIPIENT", user.email);
}
it.skipIf(!process.env.TEST_PG_SOCKET)(
  "checks portal access, trash, related records and restore against disposable local PostgreSQL",
  { timeout: 30000 },
  async () => {
    const db = database();
    expect(
      (await db`select inet_server_addr() is null as local`)[0].local,
    ).toBe(true);
    const { rpc } = websiteRPC((q, p) => db.unsafe(q, p));
    const key = crypto.randomUUID();
    const capture = await rpc("website_capture", {
      request_id: key,
      source_hash: key.replaceAll("-", "").repeat(2),
      submission: { ...claim, contact: key + "@example.invalid" },
    });
    expect(capture.data).toHaveProperty("id");
    const saveProfile = (stage: string, claim_key = key) =>
      rpc("website_demo_update", {
        claim_key,
        setup: { workspace: claim.business, modules: ["Schedule"], stage },
        rank: stage === "ranked",
      });
    expect((await saveProfile("ranked")).data).toBeNull();
    expect((await saveProfile("built")).data).toBeTruthy();
    expect((await saveProfile("ranked", crypto.randomUUID())).data).toBeNull();
    expect((await saveProfile("ranked")).data).toBe("launch");
    const query = (q: string, p: string[]) => db.unsafe(q, p);
    const input = {
      email: key + "@example.invalid",
      company: claim.business,
      plan: "launch" as const,
      captureId: String((capture.data as { id: string }).id),
    };
    expect(await transferStatus(query, input)).toMatch(/Finish/);
    expect((await saveProfile("free")).data).toBe(input.captureId);
    expect(
      await transferStatus(query, { ...input, email: "wrong@example.invalid" }),
    ).toMatch(/Matching email/);
    expect(await transferStatus(query, input)).toMatch(/Ready/);
    await invite(query, input);
    expect(await transferStatus(query, input)).toMatch(/pending/);
    const account = {
      email: input.email,
      emailVerified: true,
      id: crypto.randomUUID(),
    };
    await db.begin((tx) => redeem((q, p) => tx.unsafe(q, p), account));
    expect(await transferStatus(query, input)).toMatch(/linked to owner/);
    expect(
      await transferStatus(query, { ...input, company: "different" }),
    ).toMatch(/do not reinvite/);
    await expect(invite(query, input)).rejects.toThrow();
    const make = async (plan: "demo" | "launch" | "operator") => {
      identity();
      await invite((q, p) => db.unsafe(q, p), {
        email: user.email,
        company: "Fixture",
        plan,
      });
    };
    const get = (view: string, opts = {}) =>
      readWorkspace(filters.parse({ view, ...opts }));
    const save = (fields: Record<string, string>) => {
      const f = new FormData();
      for (const [k, v] of Object.entries(fields)) f.set(k, v);
      return writeWorkspace(f);
    };
    try {
      expect(
        matchesLedger(
          await db<
            { filename: string; digest: string }[]
          >`select * from auth.preview_history`,
        ),
      ).toBe(true);
      identity();
      await expect(get("command")).rejects.toThrow();
      await make("launch");
      const preset = {
        op: "preset",
        preset: "service",
        team: "solo",
        revision: "0",
      };
      expect(await save(preset)).toBe("saved");
      expect(await save(preset)).toBe("refresh");
      expect((await get("command"))!.org.preset).toBe("service");
      expect(await save({ ...preset, preset: "creator", revision: "1" })).toBe(
        "saved",
      );
      expect((await get("command"))!.org.preset).toBe("creator");
      expect((await get("replies"))!.entries).toHaveLength(0);
      expect((await get("command"))!.counts.summary.open_value_cents).toBe(0);
      user.emailVerified = false;
      await expect(get("command")).rejects.toThrow();
      user.emailVerified = true;
      expect((await get("command"))?.counts.total).toBe(0);
      for (let i = 0; i < 14; i++)
        expect(
          await save({
            op: "create",
            name: "Company " + i,
            location: "Somewhere",
            industry: "Printing",
            next_follow_up: "2020-01-01",
          }),
        ).toBe("saved");
      expect((await get("command"))?.counts.total).toBe(14);
      expect((await get("playbook"))?.leads).toHaveLength(14);
      expect((await get("leads", { page: 2 }))?.leads).toHaveLength(2);
      expect(
        (await get("pipeline", { stage: "Discovered", page: 2 }))?.pipeline
          ?.groups[0].leads,
      ).toHaveLength(2);
      expect(
        (await get("pipeline", { query: "Company 13" }))?.pipeline?.total,
      ).toBe(1);
      for (const v of [
        "studio",
        "company",
        "activity",
        "schedule",
        "prep",
        "research",
        "grow",
        "outreach",
        "trash",
      ])
        expect(await get(v)).toBeTruthy();
      const current = async () =>
        (await get("playbook", { query: "Company 13" }))!.leads[0];
      const flagged = await current();
      const identityFor = async () => ({
        id: flagged.id,
        revision: (await current()).revision,
      });
      expect(
        await save({ task: "hot", ...(await identityFor()), flag: "on" }),
      ).toBe("saved");
      expect(
        (await get("playbook", { lane: "hot" }))!.leads.map((l) => l.id),
      ).toEqual([flagged.id]);
      const draftForm = {
        task: "draft",
        ...(await identityFor()),
        stamp: flagged.stamp,
        email: "A personal note",
        script: "May I speak with the owner?",
      };
      expect(await save(draftForm)).toBe("saved");
      expect(await save(draftForm)).toBe("refresh");
      expect((await current()).script).toContain("owner");
      expect(
        await save({
          task: "review",
          ...(await identityFor()),
          version: String(flagged.version),
          pillar: "Digital Presence",
          source: "https://example.invalid/",
          observation: "Home",
          recommendation: "Review",
        }),
      ).toBe("saved");
      expect(
        (await current()).points.find((p) => p.pillar === "Digital Presence")
          ?.observation,
      ).toBe("Home");
      expect(
        await save({
          task: "growth",
          ...(await identityFor()),
          version: String((await current()).version),
          offer: "Website audit",
        }),
      ).toBe("saved");
      expect((await current()).offer).toBe("Website audit");
      expect(
        await save({
          task: "workflow",
          day: easternDay(),
          step: "1",
          flag: "on",
        }),
      ).toBe("saved");
      expect((await get("workflows"))!.work).toHaveLength(1);
      expect(
        await save({ task: "project", name: "Film", detail: "Local" }),
      ).toBe("saved");
      expect(
        await save({ task: "employee", name: "Staff", detail: "Local" }),
      ).toBe("saved");
      expect((await get("company"))!.entries![0].title).toBe("Staff");
      expect((await get("studio"))!.entries![0].title).toBe("Film");
      for (const view of ["company", "studio"]) {
        const [record] = (await get(view))!.entries!;
        const edit = {
          task: "record",
          view,
          id: record.id,
          revision: record.revision!,
          name: "Updated",
          detail: "Test",
        };
        expect(await save(edit)).toBe("saved");
        expect(await save(edit)).toBe("refresh");
      }
      const owner = user;
      const target = (await get("leads"))!.leads[1];
      const org = (await get("leads"))!.org.id;
      const [{ account }] =
        await db`select account from auth.preview_invites where email=${user.email}`;
      const edit = {
        op: "edit",
        id: target.id,
        revision: target.revision,
        businessRevision: target.businessRevision,
        name: "Updated business",
        industry: "Print",
        location: "West",
      };
      expect(await save(edit)).toEqual("saved");
      expect(await save(edit)).toEqual("refresh");
      await db`insert into public.outreach_drafts(organization_id,lead_id,email_draft) values (${org},${target.id},'Retain') on conflict (organization_id,lead_id) do update set email_draft='Retain'`;
      await db`insert into public.lead_notes(organization_id,lead_id,body,created_by) values (${org},${target.id},'Keep',${account})`;
      const draft = async () =>
        (await get("outreach"))!.entries!.some((row) =>
          row.detail.includes("Retain"),
        );
      expect(await draft()).toBe(true);
      const del = {
        op: "trash",
        business: edit.name,
        revision: target.revision,
        id: target.id,
        confirmed: "yes",
      };
      await expect(save({ ...del, confirmed: "" })).rejects.toThrow();
      expect(await save({ ...del, business: "Another name" })).toBe("refresh");
      expect(await save({ ...del, revision: "stale" })).toBe("refresh");
      await make("launch");
      expect(await save(del)).toBe("refresh");
      user = owner;
      await db`update public.organization_members set role='member' where organization_id=${org}`;
      await expect(save({ ...preset, revision: "2" })).rejects.toThrow();
      await expect(save(del)).rejects.toThrow();
      await expect(get("trash")).rejects.toThrow();
      await db`update public.organization_members set role='owner' where organization_id=${org}`;
      await db`insert into public.lead_bookings(organization_id,lead_id,source,event_summary,location_text,starts_at,ends_at,status,created_by)
      values(${org},${target.id},'manual','Local check','Office',now()+interval '1 day',now()+interval '25 hours','confirmed',${account})`;
      expect(await save(del)).toBe("booked");
      expect((await get("schedule"))!.calendar).toHaveLength(1);
      await db`update public.lead_bookings set status='cancelled' where organization_id=${org} and lead_id=${target.id}`;
      expect(await save(del)).toBe("deleted");
      expect((await get("command"))!.counts).toMatchObject({
        total: 13,
        due: 13,
      });
      expect((await get("pipeline"))!.pipeline?.total).toBe(13);
      expect((await get("playbook"))!.leads).toHaveLength(13);
      expect(await draft()).toBe(false);
      expect((await get("command"))!.counts.drafts).toBe(13);
      expect(
        await db`select id from public.lead_notes where lead_id=${target.id}`,
      ).toHaveLength(1);
      const trash = (await get("trash"))!.trash!;
      expect(trash.count).toBe(1);
      const restore = {
        op: "restore",
        id: target.id,
        expected_updated_at: trash.leads[0].updated_at,
      };
      await make("launch");
      await expect(save(restore)).rejects.toThrow();
      user = owner;
      expect(await save(restore)).toBe("restored");
      expect((await get("command"))!.counts).toMatchObject({
        total: 14,
        due: 14,
      });
      expect(await draft()).toBe(true);
      const lead = (await get("leads"))!.leads[0];
      const follow = {
        op: "follow",
        id: lead.id,
        revision: lead.revision,
        next_follow_up: "2035-01-01",
      };
      expect((await Promise.all([save(follow), save(follow)])).sort()).toEqual([
        "refresh",
        "saved",
      ]);
      expect((await get("playbook"))?.leads).toHaveLength(13);
      expect(await save({ task: "phone", ...(await identityFor()) })).toBe(
        "saved",
      );
      expect((await get("replies"))!.entries!.length).toBeGreaterThan(0);
      expect(
        await save({
          task: "call",
          ...(await identityFor()),
          key: crypto.randomUUID(),
          outcome: "Left Voicemail",
        }),
      ).toBe("saved");
      const next = new Date(Date.now() + 8 * 86400000);
      while ([0, 6].includes(next.getUTCDay()))
        next.setUTCDate(next.getUTCDate() + 1);
      const [book] = (await get("leads", { query: "Company 13" }))!.leads;
      const when = next.toISOString().slice(0, 10);
      expect(
        await save({
          task: "meeting",
          id: book.id,
          revision: book.revision,
          key: crypto.randomUUID(),
          day: when,
          time: "10:00",
          confirmed: "yes",
          kind: "call",
          note: "Confirmed with business",
        }),
      ).toBe("saved");
      expect(
        (await get("schedule", { day: when }))!.calendar!.some(
          (e) => e.kind === "call",
        ),
      ).toBe(true);
      const event = (await get("schedule", { day: when }))!.calendar!.find(
        (e) => e.cancellable,
      )!;
      expect(
        await save({ task: "cancel", id: event.id, confirmation: "yes" }),
      ).toBe("saved");
      expect(
        (await get("schedule", { day: when }))!.calendar!.some(
          (e) => e.id === event.id,
        ),
      ).toBe(false);
      user = { ...user, id: crypto.randomUUID() };
      await expect(get("command")).rejects.toThrow();
      await make("launch");
      expect((await get("leads"))?.leads).toHaveLength(0);
      expect(await save(follow)).toBe("refresh");
      if (
        (
          await db`select to_regclass('private.portal_delivery') is not null as installed`
        )[0].installed
      ) {
        const client = user;
        const orgId = (await get("requests"))!.org.id;
        const event = crypto.randomUUID();
        const deliver = (
          action: string,
          fields: Record<string, string> = {},
        ) => {
          const form = new FormData();
          for (const [key, value] of Object.entries({
            org: orgId,
            event: crypto.randomUUID(),
            body: "Local test",
            action,
            ...fields,
          }))
            form.set(key, value);
          return saveDelivery(form);
        };
        await expect(get("operator")).rejects.toThrow();
        await expect(deliver("done", { parent: event })).rejects.toThrow();
        expect(await deliver("request", { event })).toBe("saved");
        await expect(deliver("request", { event })).rejects.toThrow();
        user = owner;
        expect((await get("requests"))!.delivery!.items).toHaveLength(0);
        await expect(deliver("request")).rejects.toThrow();
        await make("operator");
        const queue = (await get("operator"))!.delivery!;
        expect(
          await save({
            task: "offer",
            client: orgId,
            tier: "transfer",
            note: "Review",
          }),
        ).toBe("saved");
        expect((await get("offer"))!.work[0].detail).toContain("$1470 setup");
        expect(queue.claims.length).toBeGreaterThan(0);
        expect(queue.items.some((e) => e.id === event)).toBe(true);
        await expect(
          deliver("file", { url: "javascript:alert(1)" }),
        ).rejects.toThrow();
        await expect(deliver("done", { org, parent: event })).rejects.toThrow();
        expect(await deliver("done", { parent: event })).toBe("saved");
        await expect(deliver("done", { parent: event })).rejects.toThrow();
        expect(await deliver("profile")).toBe("saved");
        expect(await deliver("approval")).toBe("saved");
        expect(
          await deliver("file", { url: "https://example.invalid/file" }),
        ).toBe("saved");
        const order = (view: string, fields: Record<string, string>) => {
          const form = new FormData();
          for (const [key, value] of Object.entries({ view, ...fields }))
            form.set(key, value);
          return saveWorkOrder(form);
        };
        const job = {
          action: "new",
          client: orgId,
          category: "Spotlight",
          name: "Site",
          due: "2027-03-01",
        };
        for (const view of ["jobs", "production"]) {
          await expect(
            order(view, { ...job, client: crypto.randomUUID() }),
          ).rejects.toThrow();
          expect(await order(view, job)).toBe("saved");
          const [first] = (await get(view))!.delivery!.orders;
          expect(first.customer).toContain(orgId);
          const next = {
            action: "advance",
            id: first.id,
            status: first.status,
          };
          expect(await order(view, next)).toBe("saved");
          expect(await order(view, next)).toBe("refresh");
          expect(await order(view, { ...next, status: "in_progress" })).toBe(
            "saved",
          );
          expect((await get(view))!.delivery!.orders[0].status).toBe(
            "complete",
          );
        }
        user = client;
        await expect(get("offer")).rejects.toThrow();
        await expect(order("jobs", job)).rejects.toThrow();
        expect(
          (await get("studio"))!.delivery!.items.some((e) => e.kind === "file"),
        ).toBe(true);
        const updates = (await get("notifications"))!.delivery!;
        expect(await save({ task: "read", id: event })).toBe("saved");
        expect((await get("notifications"))!.work[0].item).toBe(event);
        expect(updates.clients.map((c) => c.org)).toEqual([orgId]);
        expect(updates.items.filter((e) => e.mail === "queued")).toHaveLength(
          4,
        );
        expect(updates.items.find((e) => e.kind === "file")?.link).toBe(
          "https://example.invalid/file",
        );
      }
      await make("demo");
      expect((await get("leads"))?.leads).toHaveLength(3);
      await expect(save(follow)).rejects.toThrow();
      await db`update private.portal_plans set expires_at=now()-interval '1 hour' where user_id=(select account from auth.preview_invites where email=${user.email})`;
      await expect(get("command")).rejects.toThrow();
    } finally {
      await db.end();
      vi.unstubAllEnvs();
    }
  },
);
