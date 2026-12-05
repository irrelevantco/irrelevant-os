import { z } from "zod";

export const OLLAMA_ORIGIN = "http://127.0.0.1:11434";
export const LOCAL_REPLY_MS = 75_000; // Below the existing 90-second database concurrency lease.
export function replyDeadlineMs(provider: string) {
  return provider === "ollama" ? LOCAL_REPLY_MS : 45_000;
}
export function assertLocalPrompt(prompt: string) {
  if (new TextEncoder().encode(prompt).byteLength > 24576)
    throw Error(
      "Local context is too large for the reviewed 8K profile. Start a new conversation or shorten the question/selected memory. No model call was made.",
    );
}
export function localModelName(value: string) {
  const name = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\w./:-]+$/)
    .parse(value);
  if (/(:cloud|-cloud)$/i.test(name) || name.includes("://"))
    throw Error(
      "Choose downloaded local weights. Cloud models are not enabled in the local provider.",
    );
  return name;
}
export function localModelInfo(value: unknown) {
  const info = z
    .object({
      capabilities: z.array(z.string()).max(30),
      remote_model: z.string().nullish(),
      remote_host: z.string().nullish(),
    })
    .parse(value);
  if (info.remote_model || info.remote_host)
    throw Error(
      "This model routes to a remote provider. Only local weights are allowed here.",
    );
  if (
    !info.capabilities.includes("completion") ||
    !info.capabilities.includes("tools")
  )
    throw Error(
      "Choose an installed model with chat and tool support. Update Ollama if capability details are missing.",
    );
  return { local: true as const, tools: true as const };
}
async function boundedLocalJSON(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("Ollama returned no response.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 262144) {
        await reader.cancel();
        throw Error("Ollama metadata is too large.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(all));
}
export async function checkLocalModel(
  model: string,
  transport: typeof fetch = fetch,
) {
  const name = localModelName(model);
  const response = await transport(`${OLLAMA_ORIGIN}/api/show`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: name }),
    signal: AbortSignal.timeout(4000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok)
    throw Error(
      "Ollama could not find this installed model. Start Ollama, install the profile and check its name.",
    );
  return localModelInfo(await boundedLocalJSON(response));
}
export function localInferenceTransport(
  transport: typeof fetch = fetch,
): typeof fetch {
  return async (input, init) => {
    if (
      String(input) !== `${OLLAMA_ORIGIN}/v1/chat/completions` ||
      init?.method !== "POST" ||
      typeof init.body !== "string"
    )
      throw Error("Unsupported local inference endpoint.");
    const body = JSON.parse(init.body);
    localModelName(body.model);
    // Native OpenAI-compatible control: Qwen3's boolean thinking switch maps "none" to false.
    const requested = Number(body.max_tokens);
    const limit =
      Number.isFinite(requested) && requested > 0
        ? Math.min(Math.floor(requested), 512)
        : 512;
    return transport(input, {
      ...init,
      redirect: "error",
      body: JSON.stringify({
        ...body,
        reasoning_effort: "none",
        max_tokens: limit,
      }),
    });
  };
}
export async function warmLocalModel(
  model: string,
  signal: AbortSignal,
  transport: typeof fetch = fetch,
) {
  await checkLocalModel(model, transport);
  const response = await transport(`${OLLAMA_ORIGIN}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: localModelName(model),
      stream: false,
      keep_alive: "10m",
    }),
    signal,
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok)
    throw Error("Local warm-up failed. Check Ollama and free GPU memory.");
  const result = z
    .object({ done: z.literal(true) })
    .parse(await boundedLocalJSON(response));
  return result.done;
}
