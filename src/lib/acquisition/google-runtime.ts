export type GoogleRuntime = "web" | "desktop";
type Environment = Record<string, string | undefined>;
const callbackPath = "/api/integrations/google/callback";
const loopback = (url: URL) =>
  ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);

/** Server configuration, never user-agent or a browser-provided runtime flag. */
export function googleRuntime(env: Environment = process.env): GoogleRuntime {
  return env.IRRELEVANT_DESKTOP === "true" ? "desktop" : "web";
}

export function googleRedirectUri(
  origin: string,
  env: Environment = process.env,
) {
  if (googleRuntime(env) === "desktop") {
    // Electron injects its bound loopback origin. Ignore inherited hosted URLs.
    const local = new URL(env.APP_URL || origin);
    if (
      local.origin !== origin ||
      !loopback(local) ||
      local.protocol !== "http:" ||
      local.username ||
      local.password
    )
      throw Error("Desktop Google OAuth requires this app's loopback origin.");
    return `${local.origin}${callbackPath}`;
  }
  const canonical = new URL(env.NEXT_PUBLIC_APP_URL || env.APP_URL || origin);
  const redirect = new URL(env.GOOGLE_REDIRECT_URI || callbackPath, canonical);
  if (
    canonical.origin !== origin ||
    redirect.origin !== canonical.origin ||
    !(
      redirect.protocol === "https:" ||
      (redirect.protocol === "http:" && loopback(redirect))
    ) ||
    redirect.pathname !== callbackPath ||
    redirect.search ||
    redirect.hash ||
    redirect.username ||
    redirect.password
  )
    throw Error(
      "Web Google redirect must match this app's canonical callback.",
    );
  return redirect.href;
}
