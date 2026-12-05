/**
 * LLM gateway — the ONLY module in this app allowed to import a model
 * vendor SDK. Every feature (Ask, card data seeding, weekly refresh, offer
 * extraction, card radar) must call `complete()` from here, never a vendor
 * SDK directly. This is what lets LLM_PROVIDER be swapped in .env without
 * touching feature code. See build brief, sections 2.4 and 5.
 *
 * NOTE: vendor SDKs (@anthropic-ai/sdk, openai, @google/generative-ai) are
 * listed in package.json but not installed in this sandbox (no network
 * access here). Run `npm install` in an environment with network access
 * before running this project.
 */

import { z } from "zod";

export type LlmProvider = "anthropic" | "openai" | "google" | "deepseek";

export interface CompleteOptions {
  /** Max output tokens. Keep this modest; callers should ask for concise answers. */
  maxTokens?: number;
  /** Zod schema to validate a JSON response against. When set, complete()
   *  parses the model's output as JSON and throws if it doesn't match. */
  schema?: z.ZodTypeAsync | z.ZodType;
  /** System prompt / instructions, separate from the user-facing prompt. */
  system?: string;
}

export interface CompleteResult<T = string> {
  text: string;
  /** Present only when `schema` was provided and validation succeeded. */
  data?: T;
  provider: LlmProvider;
  model: string;
}

function getProvider(): LlmProvider {
  const p = process.env.LLM_PROVIDER as LlmProvider | undefined;
  if (!p) {
    throw new Error(
      "LLM_PROVIDER is not set. Set it to anthropic, openai, google, or deepseek in .env."
    );
  }
  return p;
}

async function callAnthropic(
  prompt: string,
  opts: CompleteOptions
): Promise<string> {
  // Lazy import so the other two vendor SDKs are never loaded for a given
  // provider choice.
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: process.env.LLM_API_KEY });
  const model = process.env.LLM_MODEL || "claude-sonnet-4-6";
  const resp = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 1000,
    system: opts.system,
    messages: [{ role: "user", content: prompt }],
  });
  const block = resp.content.find((b) => b.type === "text");
  return block && "text" in block ? block.text : "";
}

async function callOpenAI(
  prompt: string,
  opts: CompleteOptions
): Promise<string> {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey: process.env.LLM_API_KEY });
  const model = process.env.LLM_MODEL || "gpt-4o";
  const resp = await client.chat.completions.create({
    model,
    max_tokens: opts.maxTokens ?? 1000,
    messages: [
      ...(opts.system
        ? [{ role: "system" as const, content: opts.system }]
        : []),
      { role: "user" as const, content: prompt },
    ],
  });
  return resp.choices[0]?.message?.content ?? "";
}

async function callDeepSeek(
  prompt: string,
  opts: CompleteOptions
): Promise<string> {
  // DeepSeek exposes an OpenAI-compatible API, so we reuse the openai SDK
  // with a custom baseURL instead of pulling in a separate vendor SDK.
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({
    apiKey: process.env.LLM_API_KEY,
    baseURL: "https://api.deepseek.com",
  });
  const model = process.env.LLM_MODEL || "deepseek-chat";
  const resp = await client.chat.completions.create({
    model,
    max_tokens: opts.maxTokens ?? 1000,
    messages: [
      ...(opts.system
        ? [{ role: "system" as const, content: opts.system }]
        : []),
      { role: "user" as const, content: prompt },
    ],
  });
  return resp.choices[0]?.message?.content ?? "";
}

async function callGoogle(
  prompt: string,
  opts: CompleteOptions
): Promise<string> {
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const client = new GoogleGenerativeAI(process.env.LLM_API_KEY || "");
  const model = client.getGenerativeModel({
    model: process.env.LLM_MODEL || "gemini-1.5-pro",
    systemInstruction: opts.system,
  });
  const resp = await model.generateContent(prompt);
  return resp.response.text();
}

/**
 * The single entry point every feature must use to talk to an LLM.
 *
 * Example (structured extraction, used by Phase 2's offer parser):
 *   const OfferSchema = z.object({ title: z.string(), ... });
 *   const { data } = await complete(prompt, { schema: OfferSchema });
 */
export async function complete<T = string>(
  prompt: string,
  opts: CompleteOptions = {}
): Promise<CompleteResult<T>> {
  const provider = getProvider();
  const model = process.env.LLM_MODEL || "(provider default)";

  let text: string;
  switch (provider) {
    case "anthropic":
      text = await callAnthropic(prompt, opts);
      break;
    case "openai":
      text = await callOpenAI(prompt, opts);
      break;
    case "google":
      text = await callGoogle(prompt, opts);
      break;
    case "deepseek":
      text = await callDeepSeek(prompt, opts);
      break;
    default:
      throw new Error(`Unknown LLM_PROVIDER: ${provider}`);
  }

  const result: CompleteResult<T> = { text, provider, model };

  if (opts.schema) {
    // Models sometimes wrap JSON in prose or code fences; take the widest
    // {...} or [...] span before parsing.
    const match = text.match(/[\{\[][\s\S]*[\}\]]/);
    const jsonText = match ? match[0] : text;
    const parsed = JSON.parse(jsonText);
    result.data = (await opts.schema.parseAsync(parsed)) as T;
  }

  return result;
}
