import { z } from "zod";
import { load } from "cheerio";
import { headerAddress, rfcMessageId } from "../engine/mail";
import { googleJson } from "../acquisition/google-http";
import { SENDER_EMAIL } from "../acquisition/contracts";
import { classify } from "./reply-classifier";
type Part = {
  filename?: string;
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
};
function plain(p: Part, depth = 0): string {
  if (depth > 8 || p.filename || p.mimeType === "message/rfc822") return "";
  if (p.parts) {
    const parts =
      p.mimeType === "multipart/alternative" &&
      p.parts.some((x) => x.mimeType === "text/plain" && !x.filename)
        ? p.parts.filter((x) => x.mimeType === "text/plain")
        : p.parts;
    return parts
      .slice(0, 40)
      .map((c) => plain(c, depth + 1))
      .filter(Boolean)
      .join("\n")
      .slice(0, 50000);
  }
  if (!p.body?.data) return "";
  const text = Buffer.from(p.body.data, "base64url").toString("utf8");
  if (p.mimeType === "text/html") {
    const $ = load(text);
    $("script,style,.gmail_quote,blockquote").remove();
    return $("body").text();
  }
  return ["message/delivery-status", "text/plain"].includes(p.mimeType || "")
    ? text
    : "";
}
const message = z.object({
  id: z.string(),
  threadId: z.string(),
  internalDate: z.string(),
  labelIds: z.array(z.string()).default([]),
  payload: z
    .object({
      headers: z.array(z.object({ name: z.string(), value: z.string() })),
    })
    .passthrough(),
});
export function inbound(m: z.infer<typeof message>) {
  const h = Object.fromEntries(
    m.payload.headers.map((x) => [x.name.toLowerCase(), x.value]),
  );
  const from = headerAddress(h.from || "");
  if (
    !from ||
    from === SENDER_EMAIL ||
    m.labelIds.some((l) => ["SENT", "DRAFT", "SPAM", "TRASH"].includes(l))
  )
    return;
  const body = plain(m.payload as Part)
    .replaceAll("\0", "")
    .slice(0, 50000);
  const classification = classify(h, body);
  const recipient =
    body.match(
      /(?:Final-Recipient:\s*rfc822;\s*|delivery to\s+)([^\s<>]+@[^\s<>]+)/i,
    )?.[1] || h["x-failed-recipients"];
  return {
    message: m.id,
    thread: m.threadId,
    rfc: rfcMessageId(h["message-id"]),
    received: new Date(Number(m.internalDate)).toISOString(),
    subject: h.subject || "",
    body,
    classification,
    address:
      classification === "bounce" && recipient
        ? headerAddress(recipient) || from
        : from,
  };
}
// Fetch only the latest inbound message per thread. Never replay older messages on a rescan.
export async function syncMail(
  token: string,
  tracked: string[],
  save: (v: NonNullable<ReturnType<typeof inbound>>) => Promise<unknown>,
  page = "",
) {
  const get = (path: string) =>
    googleJson("https://gmail.googleapis.com/gmail/v1/users/me/" + path, {
      headers: { Authorization: "Bearer " + token },
    });
  const query = new URLSearchParams({
    q: "in:inbox subject:Spotlight",
    maxResults: "20",
    ...(page ? { pageToken: page } : {}),
  });
  const list =
    page === "-"
      ? { threads: [], nextPageToken: undefined }
      : z
          .object({
            threads: z.array(z.object({ id: z.string() })).default([]),
            nextPageToken: z.string().optional(),
          })
          .parse(await get("threads?" + query));
  let changed = 0,
    errors = 0;
  for (const id of new Set([...tracked, ...list.threads.map((x) => x.id)])) {
    try {
      if (!/^[\w-]{1,200}$/.test(id)) throw Error();
      const data = z
        .object({ messages: z.array(message) })
        .parse(await get("threads/" + id + "?format=full"));
      const latest = data.messages
        .filter((m) => m.threadId === id)
        .sort((a, b) => Number(b.internalDate) - Number(a.internalDate))
        .map(inbound)
        .find(Boolean);
      if (latest && (await save(latest))) changed++;
    } catch {
      errors++;
    }
  }
  return { changed, errors, next: list.nextPageToken };
}
