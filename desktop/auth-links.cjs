function authTarget(raw, origin) {
  const url = new URL(raw);
  if (
    url.protocol !== "irrelevant-os:" ||
    url.hostname !== "auth" ||
    !["/callback", "/confirm"].includes(url.pathname)
  )
    throw Error("Unsupported app link");
  const result = new URL(`/auth${url.pathname}`, origin);
  if (url.pathname === "/callback") {
    const code = url.searchParams.get("code");
    if (!code || !/^[\w-]{8,2048}$/.test(code))
      throw Error("Invalid OAuth callback");
    result.searchParams.set("code", code);
    result.searchParams.set("desktop", "1");
  } else {
    const hash = url.searchParams.get("token_hash");
    if (!hash || !/^[a-f0-9]{40,128}$/i.test(hash))
      throw Error("Invalid email link");
    result.searchParams.set("token_hash", hash);
    const next = url.searchParams.get("next");
    if (next && /^\/connect\/[\w-]{43}$/.test(next))
      result.searchParams.set("next", next);
  }
  return result.href;
}
module.exports = { authTarget };
