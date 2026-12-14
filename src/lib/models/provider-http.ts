import { lookup } from "node:dns/promises";
import https from "node:https";
import ipaddr from "ipaddr.js";
// Resolve once and pin that public address for the TLS connection. Redirects
// cannot carry the key to another host; arbitrary internal endpoints are denied.
export async function providerRequest(
  url: string,
  headers: Record<string, string>,
  body?: unknown,
) {
  const target = new URL(url);
  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    (target.port && target.port !== "443")
  )
    throw Error("HTTPS provider required");
  const answers = await lookup(target.hostname, { all: true });
  if (
    !answers.length ||
    answers.some(
      (a) =>
        !ipaddr.isValid(a.address) ||
        ipaddr.parse(a.address).range() !== "unicast",
    )
  )
    throw Error("Provider must resolve to a public address");
  const address = answers[0];
  return new Promise<unknown>((resolve, reject) => {
    const req = https.request(
      target,
      {
        method: body ? "POST" : "GET",
        headers: {
          ...headers,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        lookup: (_host, _options, cb) =>
          cb(null, address.address, address.family),
      },
      (r) => {
        let size = 0;
        const parts: Buffer[] = [];
        r.on("data", (part: Buffer) => {
          size += part.length;
          if (size > 262144) {
            r.destroy();
            reject(Error("Provider response too large"));
          } else parts.push(part);
        });
        r.on("error", () => reject(Error("Provider connection interrupted")));
        r.on("end", () => {
          if (!r.statusCode || r.statusCode < 200 || r.statusCode >= 300)
            return reject(
              Error(
                "Provider verification failed. Check the key, endpoint and model.",
              ),
            );
          try {
            resolve(JSON.parse(Buffer.concat(parts).toString()));
          } catch {
            reject(Error("Provider returned invalid JSON"));
          }
        });
      },
    );
    req.setTimeout(15000, () =>
      req.destroy(Error("Provider timed out; no automatic retry")),
    );
    req.on("error", () =>
      reject(Error("Provider unavailable; no automatic retry")),
    );
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}
