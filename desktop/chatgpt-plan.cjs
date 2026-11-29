// Personal desktop only. OAuth and credentials never enter the renderer or hosted database.
const http = require("node:http");
const {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual,
} = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const AUTH = "https://auth.openai.com";
const API = "https://api.openai.com/v1";
const SCOPES =
  "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
const secret = () => randomBytes(32).toString("base64url");
const equal = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
const hash = (value) => createHash("sha256").update(value).digest("hex");
const accountKey = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function officialAuthURL(value) {
  const url = new URL(value);
  if (url.origin !== AUTH || url.username || url.password || url.hash)
    throw Error("Unexpected OpenAI endpoint");
  return url;
}
async function limitedJSON(response, limit = 131072) {
  if (!response.body) throw Error("Empty OpenAI response");
  const reader = response.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      size += r.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw Error("OpenAI response exceeded its size limit");
      }
      chunks.push(Buffer.from(r.value));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally {
    reader.releaseLock();
  }
}
async function readBody(req, limit = 262144) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Error("Request too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function publicProfile(p) {
  return {
    id: p.id,
    email: p.email || "ChatGPT account",
    client_label: p.clientId.slice(-8),
    connected: Boolean(p.accessToken),
    expires_at: p.expiresAt || null,
    notice_pending: Boolean(p.accessToken && !p.noticeSeen),
  };
}
async function createChatGPTPlanBroker({
  directory,
  safeStorage,
  openExternal,
  transport = fetch,
  verifyIdentity: injectedVerify,
  now = Date.now,
}) {
  const capability = secret();
  const file = path.join(directory, "chatgpt-plan.bin");
  let store,
    pending,
    closed = false,
    saving = Promise.resolve();
  const refreshing = new Map(),
    active = new Map(),
    catalogs = new Map();
  const secure = () => {
    if (
      !safeStorage.isEncryptionAvailable() ||
      (process.platform === "linux" &&
        safeStorage.getSelectedStorageBackend?.() === "basic_text")
    )
      throw Error(
        "OS credential encryption is unavailable. No plaintext credentials will be saved.",
      );
  };
  async function vault() {
    secure();
    if (store) return store;
    try {
      const bytes = await fs.readFile(file);
      if (bytes.length > 1048576) throw Error("Credential store is too large");
      store = JSON.parse(safeStorage.decryptString(bytes));
      if (
        store.version !== 1 ||
        !store.hostId?.startsWith("urn:uuid:") ||
        !Array.isArray(store.profiles)
      )
        throw Error("Invalid credential store");
    } catch (e) {
      if (e.code !== "ENOENT")
        throw Error(
          "ChatGPT credentials could not be decrypted for this Windows account.",
        );
      store = { version: 1, hostId: `urn:uuid:${randomUUID()}`, profiles: [] };
      await save();
    }
    return store;
  }
  async function save() {
    secure();
    const snapshot = JSON.stringify(store);
    if (Buffer.byteLength(snapshot) > 1048576)
      throw Error("Credential store is too large");
    saving = saving
      .catch(() => {})
      .then(async () => {
        await fs.mkdir(directory, { recursive: true });
        const tmp = `${file}.${secret()}.tmp`;
        try {
          await fs.writeFile(tmp, safeStorage.encryptString(snapshot), {
            mode: 0o600,
            flag: "wx",
          });
          await fs.rename(tmp, file);
        } finally {
          await fs.rm(tmp, { force: true });
        }
      });
    return saving;
  }
  async function net(url, init = {}) {
    if (closed) throw Error("Desktop connection closed");
    return transport(url, {
      ...init,
      redirect: "error",
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(8000),
    });
  }
  let jwks;
  async function verify(token, clientId, nonce, subject) {
    if (injectedVerify) return injectedVerify(token, clientId, nonce, subject);
    const { jwtVerify, createRemoteJWKSet, customFetch } = await import("jose");
    jwks ??= createRemoteJWKSet(new URL(`${AUTH}/.well-known/jwks.json`), {
      [customFetch]: (url, options) => net(officialAuthURL(url), options),
    });
    const { payload } = await jwtVerify(token, jwks, {
      issuer: AUTH,
      audience: clientId,
      algorithms: ["RS256", "ES256"],
      requiredClaims: ["sub", "iat", "exp"],
      clockTolerance: 5,
    });
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      payload.sub.length > 256 ||
      (nonce && !equal(payload.nonce, nonce)) ||
      (subject && payload.sub !== subject)
    )
      throw Error("ChatGPT identity could not be verified");
    return payload;
  }
  function scopeFor(body) {
    if (!body || typeof body !== "object" || !accountKey(body.scope))
      throw Error("Invalid workspace scope");
    return body.scope;
  }
  async function profile(body) {
    const scope = scopeFor(body);
    const v = await vault();
    const p = v.profiles.find(
      (p) => p.scope === scope && p.id === body.account_id,
    );
    if (!p) throw Error("Choose a saved ChatGPT account");
    return p;
  }
  function clearTokens(p) {
    delete p.accessToken;
    delete p.refreshToken;
    delete p.idToken;
    delete p.expiresAt;
    delete p.scopes;
    catalogs.delete(p.id);
  }
  function applyTokens(p, tokens, identity) {
    if (
      tokens.token_type?.toLowerCase() !== "bearer" ||
      typeof tokens.access_token !== "string" ||
      tokens.access_token.length > 32768 ||
      typeof tokens.refresh_token !== "string" ||
      tokens.refresh_token.length > 32768 ||
      !Number.isFinite(tokens.expires_in) ||
      tokens.expires_in < 1 ||
      tokens.expires_in > 86400
    )
      throw Error("Incomplete ChatGPT credential response");
    const scopes =
      typeof tokens.scope === "string" ? tokens.scope.split(/\s+/) : p.scopes;
    if (
      !scopes?.includes("chatgpt.tokens.use.direct") ||
      !scopes.includes("resource.invoke")
    )
      throw Error(
        "ChatGPT plan permission was not granted. No API billing fallback was used.",
      );
    p.accessToken = tokens.access_token;
    p.refreshToken = tokens.refresh_token;
    p.expiresAt = now() + tokens.expires_in * 1000;
    p.scopes = scopes;
    if (tokens.id_token) p.idToken = tokens.id_token;
    if (identity)
      p.email =
        identity.email_verified === true && typeof identity.email === "string"
          ? identity.email.slice(0, 254)
          : "";
  }
  async function token(p) {
    if (!p.accessToken || !p.refreshToken)
      throw Error("Sign in to ChatGPT again");
    if (p.expiresAt > now() + 60000) return p.accessToken;
    if (refreshing.has(p.id)) return refreshing.get(p.id);
    const generation = p.epoch || 0;
    const job = (async () => {
      const response = await net(`${AUTH}/api/accounts/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: p.clientId,
          refresh_token: p.refreshToken,
          resource: API,
        }),
      });
      if (!response.ok) {
        if (response.status === 400 || response.status === 401) {
          clearTokens(p);
          await save();
        }
        throw Error(
          "ChatGPT renewal failed. Sign in again; no API billing fallback was used.",
        );
      }
      const tokens = await limitedJSON(response);
      if (tokens.id_token)
        await verify(tokens.id_token, p.clientId, null, p.subject);
      if (closed || (p.epoch || 0) !== generation || !p.refreshToken)
        throw Error("ChatGPT session changed during renewal");
      applyTokens(p, {
        ...tokens,
        refresh_token: tokens.refresh_token || p.refreshToken,
      });
      await save();
      return p.accessToken;
    })();
    refreshing.set(p.id, job);
    try {
      return await job;
    } finally {
      refreshing.delete(p.id);
    }
  }
  async function models(p) {
    const bearer = await token(p);
    const response = await net(`${API}/models`, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    if (!response.ok)
      throw Error(
        "ChatGPT model catalog is unavailable. Reconnect or check your plan access.",
      );
    const data = await limitedJSON(response, 1048576);
    if (!Array.isArray(data.models) || data.models.length > 512)
      throw Error("Unexpected ChatGPT model catalog");
    const result = data.models
      .filter((m) => m.visibility === "list")
      .map((m) => {
        if (
          typeof m.slug !== "string" ||
          !/^[\w./:-]{1,100}$/.test(m.slug) ||
          typeof m.display_name !== "string"
        )
          throw Error("Invalid model catalog");
        return { id: m.slug, name: m.display_name.slice(0, 150) };
      });
    catalogs.set(p.id, { at: now(), models: result });
    return result;
  }
  function finishPending(message) {
    if (!pending) return;
    const attempt = pending;
    pending = undefined;
    clearTimeout(attempt.timer);
    attempt.abort.abort();
    attempt.server.close();
    attempt.resolve?.();
    lastResult = { scope: attempt.scope, message };
  }
  let lastResult = null;
  async function connect(body) {
    const scope = scopeFor(body);
    if (pending)
      throw Error(
        "A ChatGPT sign-in is already waiting. Finish or cancel it first.",
      );
    const v = await vault();
    if (v.profiles.length >= 50 && !body.account_id)
      throw Error(
        "Remove an unused account registration before adding another",
      );
    const selected = body.account_id ? await profile(body) : null;
    if (
      selected &&
      (refreshing.has(selected.id) ||
        Array.from(active.values()).some((x) => x.id === selected.id))
    )
      throw Error("Wait for the current ChatGPT request to finish");
    const attempt = {
      scope,
      selected,
      state: secret(),
      nonce: secret(),
      verifier: secret(),
      abort: new AbortController(),
      expiresAt: now() + 5 * 60 * 1000,
    };
    const callback = http.createServer(async (req, res) => {
      const reply = (status, message) => {
        res.writeHead(status, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(
          `<meta name="viewport" content="width=device-width"><title>iRRELEVANT OS</title><body style="background:#0d0f0e;color:#f4f4f5;font:16px system-ui;padding:48px"><h1>iRRELEVANT OS</h1><p>${message}</p><p>Return to the Windows app.</p></body>`,
        );
      };
      try {
        if (
          pending !== attempt ||
          req.method !== "GET" ||
          req.headers.host !== `127.0.0.1:${callback.address()?.port}` ||
          (req.url?.length ?? 0) > 8192
        ) {
          reply(400, "Sign-in request rejected.");
          return;
        }
        if (now() >= attempt.expiresAt) {
          reply(400, "Sign-in expired.");
          finishPending("ChatGPT sign-in expired. Start a fresh attempt.");
          return;
        }
        const u = new URL(req.url, attempt.redirect);
        if (
          u.pathname !== "/auth/callback" ||
          u.searchParams.getAll("state").length !== 1 ||
          !equal(u.searchParams.get("state"), attempt.state)
        ) {
          reply(400, "Sign-in state did not match.");
          return;
        }
        if (attempt.claimed) {
          reply(409, "This sign-in was already handled.");
          return;
        }
        attempt.claimed = true;
        if (u.searchParams.has("error")) {
          reply(400, "ChatGPT sign-in or plan permission was declined.");
          finishPending(
            "ChatGPT sign-in was declined or unavailable. No account was connected.",
          );
          return;
        }
        const code = u.searchParams.get("code"),
          clientId = selected?.clientId || u.searchParams.get("client_id");
        if (
          !code ||
          u.searchParams.getAll("code").length !== 1 ||
          typeof clientId !== "string" ||
          !/^oaiapp_[\w-]{1,200}$/.test(clientId) ||
          (selected &&
            u.searchParams.has("client_id") &&
            u.searchParams.get("client_id") !== selected.clientId)
        )
          throw Error("Invalid authorization callback");
        const response = await net(`${AUTH}/api/accounts/oauth/token`, {
          method: "POST",
          signal: AbortSignal.any([
            attempt.abort.signal,
            AbortSignal.timeout(15000),
          ]),
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            client_id: clientId,
            code_verifier: attempt.verifier,
            redirect_uri: attempt.redirect,
            resource: API,
          }),
        });
        if (!response.ok) throw Error("Authorization exchange failed");
        const tokens = await limitedJSON(response);
        if (typeof tokens.id_token !== "string")
          throw Error("Missing verified identity");
        const identity = await verify(
          tokens.id_token,
          clientId,
          attempt.nonce,
          selected?.subject,
        );
        if (pending !== attempt || attempt.abort.signal.aborted)
          throw Error("Sign-in was cancelled");
        const p = {
          ...(selected || {}),
          scope,
          id: hash(`${scope}:${clientId}:${identity.sub}`),
          clientId,
          subject: identity.sub,
        };
        applyTokens(p, tokens, identity);
        if (pending !== attempt) throw Error("Sign-in was cancelled");
        const index = v.profiles.findIndex((x) => x.id === p.id);
        if (index < 0) v.profiles.push(p);
        else v.profiles[index] = p;
        v.active ??= {};
        v.active[scope] = p.id;
        await save();
        reply(
          200,
          "ChatGPT identity and plan permission verified. Choose an available model in the app; no AI request has run yet.",
        );
        finishPending(
          "ChatGPT connected. Choose a model and save your provider.",
        );
      } catch {
        reply(
          400,
          "ChatGPT sign-in could not be verified. Try again or check eligibility with OpenAI.",
        );
        finishPending(
          "ChatGPT sign-in failed verification or was unavailable. No paid API fallback was used.",
        );
      }
    });
    await new Promise((resolve, reject) => {
      callback.once("error", reject);
      callback.listen(0, "127.0.0.1", resolve);
    });
    attempt.server = callback;
    attempt.redirect = `http://127.0.0.1:${callback.address().port}/auth/callback`;
    pending = attempt;
    lastResult = null;
    attempt.timer = setTimeout(
      () => finishPending("ChatGPT sign-in expired. Start a fresh attempt."),
      5 * 60 * 1000,
    );
    attempt.timer.unref();
    const url = new URL(`${AUTH}/api/accounts/authorize`);
    const params = {
      client_id: selected?.clientId || "dynamic_agent_client",
      ext_agent_host_id: v.hostId,
      response_type: "code",
      redirect_uri: attempt.redirect,
      scope: SCOPES,
      resource: API,
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256")
        .update(attempt.verifier)
        .digest("base64url"),
    };
    if (!selected) params.agent_name_hint = "iRRELEVANT OS";
    else {
      if (selected.idToken) params.id_token_hint = selected.idToken;
      if (selected.email) params.login_hint = selected.email;
    }
    for (const [k, value] of Object.entries(params))
      url.searchParams.set(k, value);
    try {
      await openExternal(url.href);
    } catch {
      finishPending("The browser could not open. Try again.");
      throw Error("The sign-in browser could not open");
    }
    return {
      pending: true,
      message:
        "Complete ChatGPT authorization in your browser. This uses your plan allowance, not separate API billing.",
    };
  }
  const server = http.createServer(async (req, res) => {
    const json = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(data));
    };
    if (
      req.method !== "POST" ||
      req.headers.origin ||
      !equal(req.headers.authorization, `Bearer ${capability}`)
    ) {
      json(403, { error: "Desktop capability required" });
      return;
    }
    try {
      const body = await readBody(req);
      const scope = scopeFor(body);
      const op = req.url;
      if (op === "/status") {
        const v = await vault();
        json(200, {
          accounts: v.profiles
            .filter((p) => p.scope === scope)
            .map(publicProfile),
          active_id: v.active?.[scope] || null,
          pending: pending?.scope === scope,
          message: lastResult?.scope === scope ? lastResult.message : "",
        });
      } else if (op === "/connect") json(200, await connect(body));
      else if (op === "/cancel") {
        if (pending?.scope === scope)
          finishPending("ChatGPT sign-in cancelled.");
        json(200, { message: "Sign-in cancelled." });
      } else if (op === "/acknowledge") {
        const p = await profile(body);
        p.noticeSeen = true;
        await save();
        json(200, { message: "ChatGPT plan usage acknowledged." });
      } else if (op === "/select") {
        const p = await profile(body);
        for (const entry of active.values())
          if (entry.id === store.active?.[scope]) entry.controller.abort();
        if (!p.accessToken) throw Error("Reconnect that ChatGPT account");
        store.active ??= {};
        store.active[scope] = p.id;
        await save();
        json(200, { message: "ChatGPT account selected." });
      } else if (op === "/models") {
        const p = await profile(body);
        json(200, { models: await models(p) });
      } else if (op === "/disconnect") {
        const p = await profile(body);
        const renewalWasInFlight = refreshing.has(p.id);
        p.epoch = (p.epoch || 0) + 1;
        if (pending?.selected?.id === p.id)
          finishPending("Sign-in cancelled by sign-out.");
        for (const entry of active.values())
          if (entry.id === p.id) entry.controller.abort();
        let revoked = !p.refreshToken;
        if (p.refreshToken)
          try {
            const d = await net(`${AUTH}/.well-known/openid-configuration`);
            if (!d.ok) throw Error("Discovery unavailable");
            const meta = await limitedJSON(d);
            const endpoint = officialAuthURL(meta.revocation_endpoint);
            const r = await net(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({
                token: p.refreshToken,
                token_type_hint: "refresh_token",
                client_id: p.clientId,
              }),
            });
            // A concurrent rotation may have issued another renewable token.
            revoked = r.status === 200 && !renewalWasInFlight;
          } catch {}
        clearTokens(p);
        if (store.active?.[scope] === p.id) delete store.active[scope];
        await save();
        json(200, {
          message: revoked
            ? "Signed out of ChatGPT."
            : "Signed out locally. Remote revocation was not confirmed; disconnect iRRELEVANT OS in ChatGPT Settings.",
          revoked,
        });
      } else if (op === "/inference") {
        const v = await vault();
        if (v.active?.[scope] !== body.account_id)
          throw Error("ChatGPT account selection changed. Review and retry.");
        const p = await profile(body);
        if (!p.noticeSeen) throw Error("Acknowledge ChatGPT plan usage first");
        const payload = body.payload;
        if (
          !payload ||
          typeof payload !== "object" ||
          !Array.isArray(payload.input) ||
          typeof payload.model !== "string" ||
          payload.stream !== true ||
          payload.store !== false
        )
          throw Error("Invalid ChatGPT plan request");
        const banned = [
          "background",
          "conversation",
          "max_output_tokens",
          "max_tool_calls",
          "metadata",
          "moderation",
          "multi_agent",
          "prompt",
          "prompt_cache_retention",
          "safety_identifier",
          "temperature",
          "top_logprobs",
          "top_p",
          "truncation",
          "user",
          "previous_response_id",
        ];
        if (
          banned.some((k) => payload[k] !== undefined) ||
          payload.input.some((x) => x.role === "system") ||
          (payload.tools || []).some(
            (t) =>
              t.type !== "namespace" ||
              t.name !== "ir_workspace" ||
              !Array.isArray(t.tools) ||
              t.tools.some(
                (x) =>
                  x.type !== "function" ||
                  ![
                    "propose_workflow",
                    "read_growth_review",
                    "find_prospects",
                  ].includes(x.name),
              ),
          )
        )
          throw Error("Unsupported ChatGPT plan request fields");
        const catalog = catalogs.get(p.id);
        const available =
          catalog && catalog.at > now() - 300000
            ? catalog.models
            : await models(p);
        if (!available.some((x) => x.id === payload.model))
          throw Error("Choose a model available to this ChatGPT account");
        if (active.size >= 2) throw Error("Desktop ChatGPT runtime is busy");
        const id = secret(),
          controller = new AbortController();
        active.set(id, { id: p.id, controller });
        res.on("close", () => controller.abort());
        try {
          const r = await net(`${API}/responses`, {
            method: "POST",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(45000),
            ]),
            headers: {
              Authorization: `Bearer ${await token(p)}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          });
          res.writeHead(r.status, {
            "Content-Type": r.headers.get("content-type") || "application/json",
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
          });
          if (!r.ok) {
            res.end(
              JSON.stringify({
                error: {
                  message:
                    "ChatGPT request was declined. Check plan access and usage in ChatGPT Settings. No separate API billing was used.",
                  type: "chatgpt_plan_error",
                  code: "chatgpt_plan_unavailable",
                },
              }),
            );
            await r.body?.cancel();
          } else {
            if (!r.headers.get("content-type")?.includes("text/event-stream"))
              throw Error("Expected ChatGPT stream");
            let streamedBytes = 0;
            for await (const chunk of r.body) {
              streamedBytes += chunk.byteLength;
              if (streamedBytes > 2 * 1024 * 1024)
                throw Error("ChatGPT stream size limit reached");
              if (res.destroyed) break;
              if (!res.write(chunk))
                await new Promise((resolve) => {
                  const done = () => {
                    res.off("drain", done);
                    res.off("close", done);
                    resolve();
                  };
                  res.once("drain", done);
                  res.once("close", done);
                });
            }
            res.end();
          }
        } finally {
          controller.abort();
          active.delete(id);
        }
      } else json(404, { error: "Unsupported desktop operation" });
    } catch {
      if (res.headersSent) res.destroy();
      else
        json(400, {
          error:
            "ChatGPT connection unavailable. Check sign-in, model access and plan usage. No paid API fallback was used.",
        });
    }
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 10000;
  server.maxConnections = 12;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    token: capability,
    close() {
      closed = true;
      finishPending("Desktop workspace closed.");
      for (const x of active.values()) x.controller.abort();
      server.closeAllConnections();
      server.close();
    },
  };
}
module.exports = { createChatGPTPlanBroker, limitedJSON, officialAuthURL };
