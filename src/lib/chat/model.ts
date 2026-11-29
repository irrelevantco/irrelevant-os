import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { boundedCost } from "./contracts";
import type { ChatSettings } from "./contracts";
import type { chatCapabilities } from "./server";
export function chatModel(
  settings: ChatSettings,
  capabilities: Awaited<ReturnType<typeof chatCapabilities>>,
  prompt: string,
  transport: typeof fetch = fetch,
) {
  if (settings.provider === "workspace")
    return { model: null, modelName: "Workspace guide", budget: null };
  if (settings.provider === "ollama") {
    if (!capabilities.local)
      throw Error(
        "Local Ollama runs only in the bundled PC app or an enabled loopback development server. This hosted service cannot reach your PC. No paid fallback was used.",
      );
    if (!settings.model)
      throw Error("Choose an installed Ollama model in Agent settings first.");
    return {
      model: createOpenAICompatible({
        name: "ollama",
        baseURL: "http://127.0.0.1:11434/v1",
        fetch: (input, init) =>
          transport(input, { ...init, redirect: "error" }),
      }).chatModel(settings.model),
      modelName: settings.model,
      budget: null,
    };
  }
  if (!capabilities.paid || settings.daily_paid_usd <= 0)
    throw Error(
      "Paid chat is disabled. Configure a bounded server allowance and explicitly approve a workspace allowance first.",
    );
  const budget = boundedCost(prompt, process.env);
  return {
    model: createOpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      fetch: (input, init) => transport(input, { ...init, redirect: "error" }),
    }).responses(process.env.AI_CHAT_OPENAI_MODEL!),
    modelName: process.env.AI_CHAT_OPENAI_MODEL!,
    budget,
  };
}
