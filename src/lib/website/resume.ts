import { sandboxCheckout } from "./checkout";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { rinseAvailable, rinseOrder } from "./rinse";
import {
  demoUpdate,
  fees,
  hosting,
  rinsePrice,
  rinseDiscount,
  quote,
  type intake,
} from "./intake";
import { transactionalEmail } from "./transactional-email";
import type { Query, websiteRPC } from "./rpc";

type Store = ReturnType<typeof websiteRPC>;
type Submission = z.output<typeof intake>;
const sign = (purpose: string, ...parts: string[]) =>
  createHmac("sha256", process.env.WEBSITE_RATE_SECRET!)
    .update(JSON.stringify(["website-resume-v1", purpose, ...parts]))
    .digest("base64url");
const secret = (value: string) => sign("pass", value);
const recovery = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("email"),
    email: z.email().toLowerCase().max(160),
  }),
  z.strictObject({
    action: z.literal("code"),
    email: z.email().toLowerCase().max(160),
    code: z.string().regex(/^\d{6}$/),
  }),
  z.strictObject({ action: z.literal("verify"), token: z.string().max(256) }),
]);
// A link has no email, claim key or portal credential. Keep it in the URL fragment until confirmation.
async function sendEmail(
  db: Store,
  id: string,
  email: string,
  preferred: string,
  initial: boolean,
) {
  const q = db.query;
  const [row] = await q(
    "select submission->'answers'->>'route' as route,request_id::text,extract(epoch from created_at)::bigint::text as created from private.website_requests where id=$1",
    [id],
  );
  const expiry =
    Number(initial ? row.created : Math.floor(Date.now() / 1000)) + 86400;
  const nonce = initial
    ? sign("receipt", String(row.request_id))
    : randomUUID();
  const payload = [id, expiry, nonce].join(".");
  const token = payload + "." + sign("email", payload, email);
  const url = new URL("/spotlight/index.html", process.env.WEBSITE_ORIGIN);
  url.hash = "resume=" + token;
  // A retry of the initial receipt must have the same body and must not reset guesses.
  const code = String(
    100000 +
      (Buffer.from(sign("digits", token), "base64url").readUIntBE(0, 6) %
        900000),
  );
  await db.transaction(async (tx) => {
    const [saved] = await tx(
      "select receipt_sent_at from private.website_resume where capture_id=$1 for update",
      [id],
    );
    if (initial && saved.receipt_sent_at) return;
    if (!initial)
      await tx(
        "delete from private.website_passes where capture_id=$1 and purpose in ('code','email')",
        [id],
      );
    await tx(
      "insert into private.website_passes(digest,capture_id,purpose,expires_at) values($1,$2,'email',to_timestamp($3::double precision)),($4,$2,'code',to_timestamp($3::double precision)-interval '23 hours 50 minutes') on conflict do nothing",
      [secret(token), id, String(expiry), sign("code", id, email, code)],
    );
  });
  const link = url.href;
  const content = transactionalEmail([
    row.route === "site"
      ? "Your free website build, audit and Spotlight are requested. We’ll arrange setup with you. Hosting and upkeep are $97/month after launch. No tier required."
      : "Your free website, audit and Spotlight request is saved.",
    "Requested time · " + preferred,
    "We’ll confirm the appointment separately. This request does not reserve a time.",
    "On the website, open Menu → Features → Enter email code. Use the email on your request and this six-digit code within 10 minutes:",
    code,
    "Or verify and continue on any device:",
    link,
    "This link works once within 24 hours and only opens your website progress. Workspace invitations arrive separately. If you didn’t request this, ignore this email.",
  ]);
  content.html = content.html.replace(
    link,
    '<a style="color:#264513;font-weight:bold" href="' +
      link +
      '">Verify email and continue</a>',
  );
  const configured = process.env.WEBSITE_MAIL_FROM!;
  const from = /@mail\.irrelevantco\.online>?$/i.test(configured)
    ? configured
    : "iRRELEVANT CO. <no-reply@mail.irrelevantco.online>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "resume-" + secret(token),
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your Spotlight request · Verify and continue",
      ...content,
    }),
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw Error("Delivery unavailable");
}
export async function receipt(db: Store, id: string, record: Submission) {
  const q = db.query;
  const [row] = await q(
    "insert into private.website_resume(capture_id) values($1) on conflict(capture_id) do update set capture_id=excluded.capture_id returning receipt_sent_at",
    [id],
  );
  if (row.receipt_sent_at) return;
  await sendEmail(db, id, record.contact, record.preferred, true);
  await q(
    "update private.website_resume set receipt_sent_at=now() where capture_id=$1",
    [id],
  );
}

async function limited(q: Query, key: string, max: number, minutes: number) {
  const [row] = await q(
    `insert into private.website_limits(bucket,hits,expires_at) values($1,1,now()+$2::int*interval '1 minute')
 on conflict(bucket) do update set hits=case when website_limits.expires_at<=now() then 1 else website_limits.hits+1 end,
 expires_at=case when website_limits.expires_at<=now() then excluded.expires_at else website_limits.expires_at end returning hits`,
    [sign("bucket", key), String(minutes)],
  );
  return Number(row.hits) > max;
}
export async function recover(
  db: Store,
  body: unknown,
  ip: string,
  headers: HeadersInit,
) {
  const reply = (status: number, data: object = {}) =>
    Response.json(data, { status, headers });
  const parsed = recovery.safeParse(body);
  if (!parsed.success) return reply(400);
  const op = parsed.data;
  const q = db.query;
  if (await limited(q, "ip:" + ip, 25, 15)) return reply(429);
  if (op.action === "verify") {
    const parts = op.token.split(".");
    if (
      parts.length !== 4 ||
      !z.uuid().safeParse(parts[0]).success ||
      Number(parts[1]) <= Date.now() / 1000
    )
      return reply(410);
    const [row] = await q(
      "select lower(submission->>'contact') as email from private.website_requests where id=$1",
      [parts[0]],
    );
    if (
      !row ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[3]) ||
      !timingSafeEqual(
        Buffer.from(
          sign("email", parts.slice(0, 3).join("."), String(row.email)),
        ),
        Buffer.from(parts[3]),
      )
    )
      return reply(410);
    return db.transaction(async (tx) => {
      await tx(
        "select capture_id from private.website_resume where capture_id=$1 for update",
        [parts[0]],
      );
      const [used] = await tx(
        "delete from private.website_passes where digest=$1 and purpose='email' and capture_id=$2 and expires_at>now() returning capture_id",
        [secret(op.token), parts[0]],
      );
      if (!used) return reply(410);

      return reply(200, await restore(tx, parts[0]));
    });
  }
  const target = op.email;
  if (op.action === "code") {
    if (await limited(q, "guess:" + target, 10, 15)) return reply(429);
  } else if (
    (await limited(q, "cooldown:" + target, 1, 1)) ||
    (await limited(q, "send:" + target, 4, 60))
  )
    return reply(429);
  const [row] = await q(
    `select r.id,r.submission->>'preferred' as preferred from private.website_requests r join private.website_resume s on s.capture_id=r.id
 where r.submission->>'claim'='Free Spotlight visit' and lower(r.submission->>'contact')=$1 order by r.created_at desc limit 1`,
    [target],
  );
  if (op.action === "code") {
    if (!row) return reply(410);
    const id = String(row.id);
    return db.transaction(async (tx) => {
      await tx(
        "select capture_id from private.website_resume where capture_id=$1 for update",
        [id],
      );
      const [pass] = await tx(
        "update private.website_passes set attempts=attempts+1 where capture_id=$1 and purpose='code' and expires_at>now() and attempts<5 returning digest",
        [id],
      );
      if (
        !pass ||
        !timingSafeEqual(
          Buffer.from(String(pass.digest)),
          Buffer.from(sign("code", id, target, op.code)),
        )
      )
        return reply(410);
      await tx("delete from private.website_passes where digest=$1", [
        String(pass.digest),
      ]);
      return reply(200, await restore(tx, id));
    });
  }
  await q("delete from private.website_passes where expires_at<now()", []);
  await q("delete from private.website_limits where expires_at<now()", []);
  if (row) {
    try {
      await sendEmail(db, String(row.id), target, String(row.preferred), false);
    } catch {
      console.warn("Website recovery delivery unavailable");
    }
  }
  return reply(202);
}

function pricing(state: Progress) {
  return {
    fees,
    hosting,
    rinsePrice,
    rinseDiscount,
    verifiedRinse: state.rinsePaid === true,
    rinseAvailable: rinseAvailable(),
  };
}

async function restore(q: Query, id: string) {
  await q(
    "delete from private.website_passes where capture_id=$1 and purpose in ('email','code')",
    [id],
  );
  await q(
    "update private.website_resume set verified_at=now() where capture_id=$1",
    [id],
  );
  const key = randomUUID();
  await q(
    "insert into private.website_passes(digest,capture_id,purpose,expires_at) values($1,$2,$3,now()+interval '24 hours')",
    [secret(key), id, "email-session"],
  );
  const [row] = await q(
    `select r.submission,d.workspace,d.modules,d.stage,s.state,
 case when i.email is null then 'none' when i.email<>lower(r.submission->>'contact') then 'mismatch'
 when i.account is not null or i.expires_at>now() then 'approved' else 'expired' end as invitation
 from private.website_requests r join private.website_resume s on s.capture_id=r.id
 left join private.website_demo_profiles d on d.capture_id=r.id
 left join auth.preview_invites i on i.capture_id=r.id where r.id=$1`,
    [id],
  );
  const { answers, preferred, business, name, town, notes, contact } =
    row.submission as Submission;
  const stage = row.stage ?? "scheduled";
  return {
    key,
    answers,
    preferred,
    business,
    name,
    town,
    notes,
    email: contact,
    workspace: row.workspace || business,
    modules: row.modules,
    stage,
    state: row.state,
    invitation: row.invitation,
    ...(stage === "plan"
      ? {
          checkout: sandboxCheckout(
            id,
            (row.state as Progress).selection,
            (row.state as Progress).rinsePaid === true,
          ),
        }
      : {}),
    ...(stage === "ranked" || stage === "free" || stage === "plan"
      ? { tier: quote(answers).tier, ...pricing(row.state as Progress) }
      : {}),
  };
}

const task = z.discriminatedUnion("task", [
  z.strictObject({ task: z.literal("schedule"), value: z.literal(true) }),
  z.strictObject({
    task: z.literal("followup"),
    index: z.int().min(0).max(4),
    value: z.boolean(),
  }),
  z.strictObject({
    task: z.literal("draft"),
    index: z.int().min(0).max(2),
    value: z.literal(true),
  }),
  z.strictObject({
    task: z.literal("lead"),
    index: z.int().min(0).max(4),
    value: z.int().min(1).max(2),
  }),
]);
const position = z.strictObject({
  page: z.enum(["rank", "approved", "pay"]),
});
type Progress = {
  schedule?: boolean;
  followup?: boolean[];
  draft?: boolean[];
  lead?: number[];
  page?: string;
  selection?: string;
  rinseOrder?: string;
  rinsePaid?: boolean;
};
const initialLeads = [0, 0, 1, 1, 2];
function complete(state: Progress) {
  return (
    state.schedule &&
    state.followup?.some(Boolean) &&
    state.draft?.some(Boolean) &&
    state.lead?.some((n, i) => n > initialLeads[i])
  );
}

export async function progress(
  db: Store,
  key: string,
  body: unknown,
  headers: HeadersInit,
) {
  const rinse = z
    .strictObject({ rinse: z.enum(["start", "confirm"]) })
    .safeParse(body);
  const event = task.safeParse(body),
    page = position.safeParse(body),
    update = demoUpdate.safeParse(body);
  const reply = (status = 409, data: object = {}) =>
    Response.json(data, { status, headers });
  if (!rinse.success && !event.success && !page.success && !update.success)
    return reply(400);
  return db.transaction(async (q) => {
    const [row] = await q(
      `select s.capture_id as id,s.state,r.submission,d.stage,d.workspace,d.modules
    from private.website_resume s join private.website_requests r on r.id=s.capture_id
    left join private.website_demo_profiles d on d.capture_id=s.capture_id
    where ((r.request_id=$1 and r.created_at>now()-interval '24 hours') or
    exists(select from private.website_passes p where p.capture_id=s.capture_id and p.digest=$2
    and p.purpose='email-session' and p.expires_at>now()))
    and r.submission->>'claim'='Free Spotlight visit' and r.notified_at is not null for update of s`,
      [key, secret(key)],
    );
    if (!row) return reply();
    const state = row.state as Progress,
      id = String(row.id);
    const persist = () =>
      q(
        "update private.website_resume set state=$2::text::jsonb,updated_at=now() where capture_id=$1",
        [id, JSON.stringify(state)],
      );
    if (rinse.success) {
      if (
        !["ranked", "plan", "free"].includes(String(row.stage)) ||
        !rinseAvailable()
      )
        return reply();
      if (!state.rinsePaid) {
        const order = await rinseOrder(
          id,
          state.rinseOrder,
          rinse.data.rinse === "confirm",
        );
        state.rinseOrder = order.order;
        if (order.paid) state.rinsePaid = true;
        await persist();
        if (order.url) return reply(200, { url: order.url });
      }
      return reply(200, {
        ...pricing(state),
        checkout: sandboxCheckout(
          id,
          state.selection,
          state.rinsePaid === true,
        ),
      });
    }
    if (event.success) {
      if (row.stage !== "built") return reply();
      const e = event.data;
      if (e.task === "schedule") state.schedule = true;
      else if (e.task === "lead") {
        const leads = (state.lead ??= [...initialLeads]);
        if (e.value < leads[e.index] || e.value > leads[e.index] + 1)
          return reply();
        leads[e.index] = e.value;
      } else {
        const flags = (state[e.task] ??= Array(e.task === "draft" ? 3 : 5).fill(
          false,
        ));
        flags[e.index] = e.value;
      }
      await persist();
      return reply(200, { saved: true });
    }
    if (page.success) {
      if (row.stage === "ranked" && page.data.page !== "pay")
        Object.assign(state, page.data);
      else if (
        row.stage === "plan" &&
        (page.data.page !== "pay" || state.selection !== "launch")
      )
        state.page = page.data.page;
      else return reply();
      await persist();
      return reply(200, { saved: true });
    }
    if (!update.success) return reply(400);
    const { profile, selection } = update.data;
    const stage = profile.stage;
    if (
      row.stage &&
      (row.workspace !== profile.workspace ||
        JSON.stringify(row.modules) !== JSON.stringify(profile.modules))
    )
      return reply();
    if (stage === "built") {
      if (row.stage && row.stage !== "built") return reply();
      if (!row.stage)
        await q(
          "insert into private.website_demo_profiles(capture_id,workspace,modules,stage) values($1,$2,$3::text::jsonb,'built')",
          [id, profile.workspace, JSON.stringify(profile.modules)],
        );
    } else {
      if (stage === "ranked") {
        if (
          !complete(state) ||
          !["built", "ranked"].includes(String(row.stage))
        )
          return reply();
        state.page ??= "rank";
      } else {
        if (!["ranked", "plan", "free"].includes(String(row.stage)))
          return reply();
        if (
          row.stage !== "ranked" &&
          (row.stage !== stage || state.selection !== selection)
        ) {
          const [linked] = await q(
            "select 1 from auth.preview_invites where capture_id=$1",
            [id],
          );
          if (linked) return reply();
        }
        if (stage === "plan" && !selection) return reply(400);
        state.selection = selection;
        state.page = stage === "plan" ? "approved" : "rank";
      }
      await q(
        "update private.website_demo_profiles set stage=$2,updated_at=now() where capture_id=$1",
        [id, stage],
      );
      await persist();
    }
    return reply(
      200,
      stage === "ranked"
        ? {
            tier: quote((row.submission as Submission).answers).tier,
            ...pricing(state),
          }
        : stage === "plan"
          ? {
              id,
              checkout: sandboxCheckout(
                id,
                selection,
                state.rinsePaid === true,
              ),
            }
          : { id },
    );
  });
}
