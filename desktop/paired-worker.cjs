const { randomBytes, createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const token = () => randomBytes(32).toString("base64url");
function createPairedWorker({
  directory,
  safeStorage,
  appOrigin,
  publicOrigin,
  executorToken,
  sessionFetch,
  request = fetch,
}) {
  let pending = null,
    credential = null,
    timer = null,
    busy = false,
    closed = false;
  const file = path.join(directory, "paired-worker.bin");
  async function persist(value) {
    if (!safeStorage.isEncryptionAvailable())
      throw Error("Windows credential encryption is unavailable");
    await fs.writeFile(file, safeStorage.encryptString(JSON.stringify(value)), {
      mode: 0o600,
    });
  }
  async function start() {
    try {
      credential = JSON.parse(
        safeStorage.decryptString(await fs.readFile(file)),
      );
      if (credential.origin !== publicOrigin) credential = null;
    } catch {}
    timer = setInterval(tick, 15000);
    timer.unref?.();
    void tick();
  }
  async function pair() {
    if (!safeStorage.isEncryptionAvailable())
      throw Error("Windows credential encryption is unavailable");
    const secret = token(),
      poll = token(),
      value = { secret, poll, origin: publicOrigin };
    const r = await sessionFetch(`${appOrigin}/api/connect`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Origin: appOrigin },
      body: JSON.stringify({
        op: "create",
        provider_kind: "paired_pc",
        desktop_poll_hash: hash(poll),
        device_secret_hash: hash(secret),
        device_name: "Windows PC · RTX 3060 8GB",
      }),
    });
    const data = await r.json();
    if (!r.ok || typeof data.url !== "string")
      throw Error("Sign in to the bundled workspace before pairing");
    pending = { ...value, expires: Date.now() + 600000 };
    return { url: data.url };
  }
  async function tick() {
    if (busy || closed) return;
    busy = true;
    try {
      if (pending) {
        if (pending.expires < Date.now()) pending = null;
        else {
          const r = await request(`${publicOrigin}/api/worker/pair-status`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ poll: pending.poll }),
            signal: AbortSignal.timeout(10000),
            redirect: "error",
          });
          const status = await r.json();
          if (r.ok && status.approved) {
            credential = { origin: publicOrigin, secret: pending.secret };
            await persist(credential);
            pending = null;
          }
        }
      }
      if (!credential) return;
      const call = async (body) => {
        const r = await request(`${publicOrigin}/api/worker/claim`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${credential.secret}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
          redirect: "error",
        });
        if (r.status === 401) {
          credential = null;
          await fs.rm(file, { force: true });
          throw Error("Worker revoked");
        }
        if (!r.ok) throw Error("Task request unavailable");
        return r.json();
      };
      const task = await call({ op: "claim" });
      if (!task) return;
      if (
        task.version !== 1 ||
        task.max_tokens > 512 ||
        task.timeout_seconds > 180
      )
        throw Error("Unsupported task");
      let heartbeat = setInterval(() => {
        void call({ op: "heartbeat" }).catch(() => {});
      }, 20000);
      heartbeat.unref?.();
      try {
        const response = await request(`${appOrigin}/api/worker/execute`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${executorToken}`,
          },
          body: JSON.stringify(task),
          signal: AbortSignal.timeout(task.timeout_seconds * 1000 - 5000),
          redirect: "error",
        });
        const result = await response.json();
        if (!response.ok) throw Error("Local task incomplete");
        await call({
          op: "finish",
          id: task.id,
          lease: task.lease,
          result: result.result,
        });
      } catch {
        if (credential)
          await call({
            op: "finish",
            id: task.id,
            lease: task.lease,
            error:
              "Local result uncertain. Review manually; never automatically retried.",
          }).catch(() => {});
      } finally {
        clearInterval(heartbeat);
        heartbeat = null;
      }
    } catch {
    } finally {
      busy = false;
    }
  }
  return {
    start,
    pair,
    close() {
      closed = true;
      clearInterval(timer);
      pending = null;
      credential = null;
    },
  };
}
module.exports = { createPairedWorker };
