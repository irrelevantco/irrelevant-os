// Synthetic loopback-only fixture; never included in desktop/web packages.
const {
  randomBytes,
  randomUUID,
  createCipheriv,
  createDecipheriv,
  createHash,
} = require("node:crypto");
const { createChatGPTPlanBroker } = require("../../desktop/chatgpt-plan.cjs");
async function chatGPTFixture(directory) {
  const { generateKeyPair, exportJWK, SignJWT } = await import("jose");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = {
    ...(await exportJWK(publicKey)),
    kid: "synthetic-key",
    alg: "RS256",
    use: "sig",
  };
  const key = randomBytes(32),
    urls = [],
    grants = new Map(),
    payloads = [],
    authorizations = [];
  let count = 0,
    current = Date.now();
  const controls = {
    encrypted: true,
    nonce: null,
    issuer: null,
    scopes: null,
    expires: 3600,
    mode: "complete",
    refreshes: 0,
    revocations: 0,
    holdRefresh: null,
  };
  const safeStorage = {
    isEncryptionAvailable: () => controls.encrypted,
    encryptString(value) {
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([
        cipher.update(value, "utf8"),
        cipher.final(),
      ]);
      return Buffer.concat([iv, cipher.getAuthTag(), data]);
    },
    decryptString(bytes) {
      const d = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      d.setAuthTag(bytes.subarray(12, 28));
      return Buffer.concat([d.update(bytes.subarray(28)), d.final()]).toString(
        "utf8",
      );
    },
  };
  async function tokens(grant) {
    return {
      access_token: `SYNTHETIC_ACCESS_${randomUUID()}`,
      refresh_token: `SYNTHETIC_REFRESH_${randomUUID()}`,
      token_type: "Bearer",
      expires_in: controls.expires,
      scope:
        controls.scopes ||
        "openid email profile offline_access resource.invoke chatgpt.tokens.use.direct",
      id_token: await new SignJWT({
        nonce: controls.nonce || grant.nonce,
        email: "synthetic-chatgpt@example.test",
        email_verified: true,
      })
        .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
        .setIssuer(controls.issuer || "https://auth.openai.com")
        .setAudience(grant.clientId)
        .setSubject("synthetic-subject")
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(privateKey),
    };
  }
  let lastGrant;
  const transport = async (input, init = {}) => {
    const url = String(input);
    if (url === "https://auth.openai.com/.well-known/jwks.json")
      return Response.json({ keys: [jwk] });
    if (url === "https://auth.openai.com/.well-known/openid-configuration")
      return Response.json({
        revocation_endpoint:
          "https://auth.openai.com/api/accounts/oauth/revoke",
      });
    if (url === "https://auth.openai.com/api/accounts/oauth/revoke") {
      controls.revocations++;
      return new Response(null, { status: 200 });
    }
    if (url === "https://auth.openai.com/api/accounts/oauth/token") {
      const body = new URLSearchParams(init.body);
      if (body.get("grant_type") === "refresh_token") {
        controls.refreshes++;
        if (controls.holdRefresh) await controls.holdRefresh;
        return Response.json(await tokens(lastGrant));
      }
      const grant = grants.get(body.get("code"));
      if (
        !grant ||
        body.get("client_id") !== grant.clientId ||
        body.get("redirect_uri") !== grant.redirect ||
        body.get("resource") !== "https://api.openai.com/v1" ||
        createHash("sha256")
          .update(body.get("code_verifier") || "")
          .digest("base64url") !== grant.challenge
      )
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      grants.delete(body.get("code"));
      lastGrant = grant;
      return Response.json(await tokens(grant));
    }
    if (url === "https://api.openai.com/v1/models") {
      authorizations.push(init.headers.Authorization);
      return Response.json({
        models: [
          {
            slug: "synthetic-chatgpt-model",
            display_name: "Synthetic ChatGPT model",
            visibility: "list",
          },
        ],
      });
    }
    if (url === "https://api.openai.com/v1/responses") {
      if (controls.mode === "oversize")
        return new Response("x".repeat(2 * 1024 * 1024 + 1), {
          headers: { "Content-Type": "text/event-stream" },
        });
      authorizations.push(init.headers.Authorization);
      const payload = JSON.parse(init.body);
      payloads.push(payload);
      const events = [],
        id = `msg_${payloads.length}`;
      const add = (type, other) => events.push({ type, ...other });
      add("response.created", {
        response: {
          id: `resp_${payloads.length}`,
          created_at: Math.floor(current / 1000),
          model: payload.model,
        },
      });
      const shouldTool =
        JSON.stringify(payload.input).includes("Fixture plan tool") &&
        !payload.input.some((x) => x.type === "function_call_output");
      if (shouldTool) {
        const tool = {
          type: "function_call",
          id: "fc_synthetic",
          call_id: "call_synthetic",
          name: "propose_workflow",
          namespace: "ir_workspace",
          arguments: JSON.stringify({ kind: "resume", lead_id: null }),
          status: "completed",
        };
        add("response.output_item.added", { output_index: 0, item: tool });
        add("response.output_item.done", { output_index: 0, item: tool });
      } else {
        add("response.output_item.added", {
          output_index: 0,
          item: { type: "message", id },
        });
        add("response.output_text.delta", {
          item_id: id,
          output_index: 0,
          delta:
            "Synthetic ChatGPT plan response. No separate API key was used.",
        });
        add("response.output_item.done", {
          output_index: 0,
          item: {
            type: "message",
            id,
            role: "assistant",
            content: [
              {
                type: "output_text",
                text: "Synthetic ChatGPT plan response. No separate API key was used.",
                annotations: [],
              },
            ],
          },
        });
      }
      if (controls.mode === "complete")
        add("response.completed", {
          response: {
            usage: {
              input_tokens: 30,
              output_tokens: 20,
              input_tokens_details: { cached_tokens: 0 },
              output_tokens_details: { reasoning_tokens: 0 },
            },
          },
        });
      else if (controls.mode === "failed")
        add("response.failed", {
          sequence_number: 4,
          response: {
            error: {
              code: "subscription_sharing_usage_limit_exceeded",
              message: "Synthetic plan usage limit",
            },
            usage: { input_tokens: 30, output_tokens: 20 },
          },
        });
      else if (controls.mode === "incomplete")
        add("response.incomplete", {
          response: { incomplete_details: { reason: "max_output_tokens" } },
        });
      if (controls.mode === "hold")
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  events.map((x) => `data: ${JSON.stringify(x)}\n\n`).join(""),
                ),
              );
              init.signal.addEventListener(
                "abort",
                () => controller.error(new Error("Synthetic stream aborted")),
                { once: true },
              );
            },
          }),
          { headers: { "Content-Type": "text/event-stream" } },
        );
      return new Response(
        events.map((x) => `data: ${JSON.stringify(x)}\n\n`).join(""),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    }
    throw Error("Unexpected fixture destination");
  };
  const broker = await createChatGPTPlanBroker({
    directory,
    safeStorage,
    openExternal: async (url) => {
      urls.push(url);
    },
    transport,
    now: () => current,
  });
  const call = async (op, body, headers = {}) =>
    fetch(`${broker.url}/${op}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${broker.token}`,
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    });
  async function approve({ wrongState = false } = {}) {
    const u = new URL(urls.at(-1));
    const clientId =
      u.searchParams.get("client_id") === "dynamic_agent_client"
        ? `oaiapp_fixture_${++count}`
        : u.searchParams.get("client_id");
    const code = randomUUID(),
      redirect = u.searchParams.get("redirect_uri");
    grants.set(code, {
      clientId,
      redirect,
      nonce: u.searchParams.get("nonce"),
      challenge: u.searchParams.get("code_challenge"),
    });
    const callback = new URL(redirect);
    callback.searchParams.set(
      "state",
      wrongState ? "wrong" : u.searchParams.get("state"),
    );
    callback.searchParams.set("code", code);
    callback.searchParams.set("client_id", clientId);
    return fetch(callback, { redirect: "error" });
  }
  return {
    broker,
    call,
    approve,
    controls,
    urls,
    payloads,
    authorizations,
    advance: (ms) => {
      current += ms;
    },
    close: () => broker.close(),
  };
}
module.exports = { chatGPTFixture };
