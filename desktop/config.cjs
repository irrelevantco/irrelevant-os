const { parseEnv } = require("node:util");
function validateConfig(raw) {
  if (!raw || typeof raw !== "object")
    throw new Error("Invalid connection settings.");
  if (raw.mode === "hosted") {
    const url = new URL(String(raw.appUrl || ""));
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Hosted app address must use HTTPS without credentials.");
    return { mode: "hosted", appUrl: url.origin };
  }
  if (raw.mode !== "bundled") throw new Error("Choose a connection mode.");
  const url = new URL(String(raw.supabaseUrl || ""));
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(url.hostname))
    )
  )
    throw new Error(
      "Use a hosted HTTPS Supabase URL, or the loopback local Supabase URL.",
    );
  const key = String(raw.publishableKey || "").trim();
  if (key.length < 20 || key.length > 3000)
    throw new Error("Enter a Supabase publishable/anon key.");
  if (!key.startsWith("sb_publishable_")) {
    let claims;
    try {
      claims = JSON.parse(
        Buffer.from(key.split(".")[1] || "", "base64url").toString(),
      );
    } catch {
      throw new Error("Invalid publishable/anon key.");
    }
    if (claims.role !== "anon")
      throw new Error(
        "Only publishable/anon keys are allowed. Never use a service-role key.",
      );
  }
  const email = String(raw.operatorEmail || "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new Error("Enter your operator account email.");
  return {
    mode: "bundled",
    supabaseUrl: url.origin,
    publishableKey: key,
    operatorEmail: email,
    ...(raw.publicAppUrl
      ? {
          publicAppUrl: validateConfig({
            mode: "hosted",
            appUrl: raw.publicAppUrl,
          }).appUrl,
        }
      : {}),
  };
}
function importEnvironment(text) {
  if (text.trimStart().startsWith("{")) {
    const file = JSON.parse(text);
    if (
      file.format !== "irrelevant-desktop-connection" ||
      file.version !== 1 ||
      file.connection?.mode !== "bundled"
    )
      throw new Error("Choose an iRRELEVANT desktop connection file.");
    const { supabaseUrl, publishableKey, operatorEmail } = validateConfig(
      file.connection,
    );
    return { supabaseUrl, publishableKey, operatorEmail };
  }
  const env = parseEnv(text);
  return {
    supabaseUrl: env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "",
    publishableKey:
      env.SUPABASE_PUBLISHABLE_KEY ||
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "",
  };
}
module.exports = { validateConfig, importEnvironment };

// Product compatibility only, never proof of identity, membership or trust.
async function verifyHostedApplication(appUrl, request = fetch) {
  const config = validateConfig({ mode: "hosted", appUrl });
  const message =
    "This address is not a recognized iRRELEVANT OS app. Enter the hosted OS address, not a company website or Framer page. Your previous connection is retained. If you host OS yourself, update it before connecting.";
  let response;
  try {
    response = await request(`${config.appUrl}/api/app-identity`, {
      redirect: "error",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw Error(
      "The hosted app could not be reached. Check the OS address and your connection, then try again. Your previous connection is retained.",
    );
  }
  if (response.status >= 500 || response.status === 429)
    throw Error(
      "The hosted app is starting or temporarily unavailable. Wait a moment, then try again. Your previous connection is retained.",
    );
  try {
    if (
      !response.ok ||
      !response.headers.get("content-type")?.includes("application/json")
    )
      throw Error(message);
    const reader = response.body?.getReader();
    if (!reader) throw Error(message);
    let text = "",
      size = 0;
    try {
      const decoder = new TextDecoder();
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 2048) throw Error(message);
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }
    const data = JSON.parse(text);
    if (
      data.application !== "irrelevant-os" ||
      data.protocol !== 1 ||
      data.dashboard !== "/dashboard"
    )
      throw Error(message);
  } catch {
    throw Error(message);
  }
}
module.exports.verifyHostedApplication = verifyHostedApplication;
