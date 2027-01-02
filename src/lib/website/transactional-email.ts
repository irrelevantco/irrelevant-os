import { support } from "./contact";
import { previewOrigin } from "../neon/preview";

const contact = previewOrigin + "/spotlight/index.html#contact";
const portal = previewOrigin + "/portal";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function transactionalEmail(lines: string[], invite = false) {
  const body = lines.filter(Boolean).join("\n");
  const notice = "This is an automated message. Replies aren’t monitored.";
  const htmlBody = escapeHtml(body).replaceAll("\n", "<br>");
  return {
    text: [
      body,
      "",
      "iRRELEVANT CO.",
      notice,
      "Need help? Contact our team at " + contact,
      [support.email, support.phone, support.instagram].join(" · "),
    ].join("\n"),
    html: `<div style="max-width:560px;margin:auto;font:16px/1.6 Arial,sans-serif;color:#172014">
      <div style="padding:24px 0">${invite ? htmlBody.replace(portal, `<a href="${portal}" style="color:#264513;font-weight:bold">your workspace</a>`) : htmlBody}</div>
      <div style="border-top:3px solid #c5f64b;padding:18px 22px;background:#10150e;color:#f7faf4;border-radius:0 0 14px 14px">
        <strong style="letter-spacing:1px">iRRELEVANT CO.</strong>
        <p style="margin:8px 0;font-size:14px">${notice}</p>
        <a href="${contact}" style="color:#d2ff78">Contact our team</a><br>
        <a href="mailto:${support.email}" style="color:#d2ff78;overflow-wrap:anywhere">${support.email}</a><br>
        <a href="${support.tel}" style="color:#d2ff78">${support.phone}</a> ·
        <a href="${support.profile}" style="color:#d2ff78">${support.instagram}</a>
      </div></div>`,
  };
}
