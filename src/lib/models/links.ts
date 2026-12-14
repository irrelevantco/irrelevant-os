import {
  createHash,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
export const randomToken = () => randomBytes(32).toString("base64url");
export function tokenHash(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error("Invalid link token");
  return createHash("sha256").update(token).digest("hex");
}
export function safeNext(value: unknown) {
  return typeof value === "string" &&
    (/^\/connect\/[A-Za-z0-9_-]{43}$/.test(value) ||
      value === "/dashboard" ||
      value === "/operator")
    ? value
    : "/dashboard";
}
export function publicAppURL() {
  const raw =
      process.env.IR_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://irrelevant-os-personal.onrender.com",
    u = new URL(raw);
  if (u.protocol !== "https:" || u.username || u.password)
    throw Error("Configure the public HTTPS application URL");
  return u.origin;
}
export function boundGrant(
  org: string,
  user: string,
  key: string,
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify({ org, user, expires: now + 600000 }),
  ).toString("base64url");
  return `${payload}.${createHmac("sha256", key).update(payload).digest("base64url")}`;
}
export function readGrant(value: string, key: string, now = Date.now()) {
  const [p, s, ...rest] = value.split(".");
  if (!p || !s || rest.length) return null;
  const expected = createHmac("sha256", key).update(p).digest("base64url");
  if (
    s.length !== expected.length ||
    !timingSafeEqual(Buffer.from(s), Buffer.from(expected))
  )
    return null;
  try {
    const v = JSON.parse(Buffer.from(p, "base64url").toString());
    return typeof v.org === "string" &&
      typeof v.user === "string" &&
      v.expires > now
      ? v
      : null;
  } catch {
    return null;
  }
}
