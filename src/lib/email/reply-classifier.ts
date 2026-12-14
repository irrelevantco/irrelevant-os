export function classify(headers: Record<string, string>, body: string) {
  const h = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const dsn =
    /mailer-daemon|postmaster@/i.test(h.from || "") ||
    /delivery-status/i.test(h["content-type"] || "") ||
    /^Final-Recipient:/im.test(body);
  if (dsn) {
    const code =
      body.match(/^Status:\s*([45])\.\d+\.\d+/im) ??
      body.match(/\b([45])\.\d+\.\d+\b/);
    return code?.[1] === "5" ? "bounce" : "auto_reply";
  }
  if (
    (h["auto-submitted"] && h["auto-submitted"].toLowerCase() !== "no") ||
    "x-autoreply" in h ||
    "x-auto-response-suppress" in h ||
    /out of (?:the )?office|automatic reply|on vacation/i.test(
      (h.subject || "") + " " + body.slice(0, 300),
    )
  )
    return "auto_reply";
  return "genuine";
}
