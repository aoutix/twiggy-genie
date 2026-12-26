// Minimal Gemini REST client: streaming generateContent with function calling.
import type { Env } from "../types";
import { AppError } from "../util";

export interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string };
}
export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}
export interface FunctionDeclaration {
  name: string;
  description?: string;
  parametersJsonSchema?: unknown;
}
export interface Usage {
  input_tokens: number;
  output_tokens: number;
}

// USD per 1M tokens (input, output incl. thinking). Override with GEMINI_PRICE_IN / GEMINI_PRICE_OUT.
const PRICES: Record<string, [number, number]> = {
  "gemini-2.5-flash": [0.3, 2.5],
  "gemini-2.5-flash-lite": [0.1, 0.4],
  "gemini-2.5-pro": [1.25, 10],
  "gemini-3-flash-preview": [0.5, 3],
  "gemini-3.1-flash-lite": [0.25, 1.5],
  "gemini-3.5-flash-lite": [0.3, 2.5],
};
export function priceFor(env: Env & { GEMINI_PRICE_IN?: string; GEMINI_PRICE_OUT?: string }, model: string): [number, number] {
  if (env.GEMINI_PRICE_IN && env.GEMINI_PRICE_OUT) return [Number(env.GEMINI_PRICE_IN), Number(env.GEMINI_PRICE_OUT)];
  return PRICES[model] ?? [0.5, 3];
}
export function costUsd(env: Env, model: string, u: Usage): number {
  const [pin, pout] = priceFor(env, model);
  return (u.input_tokens * pin + u.output_tokens * pout) / 1_000_000;
}

export type StreamEvent = { type: "text"; text: string } | { type: "done"; parts: GeminiPart[]; usage: Usage; finishReason?: string; model: string };

function thinkingConfig(env: Env, model: string) {
  if (model.startsWith("gemini-2.5")) return { thinkingBudget: Number(env.GEMINI_THINKING_BUDGET ?? 512) };
  if (model.startsWith("gemini-3")) return { thinkingLevel: env.GEMINI_THINKING_LEVEL ?? "low" };
  return undefined;
}

/** Primary model, then fallbacks (used only when the primary keeps returning 429/5xx). */
export function modelChain(env: Env): string[] {
  return [env.GEMINI_MODEL, ...(env.GEMINI_FALLBACK_MODELS ?? "").split(",").map((m) => m.trim()).filter(Boolean)];
}

export async function* streamGenerate(
  env: Env,
  req: { system: string; contents: GeminiContent[]; tools: FunctionDeclaration[]; chain?: string[]; toolMode?: "AUTO" | "NONE" },
  signal?: AbortSignal,
): AsyncGenerator<StreamEvent> {
  if (!env.GEMINI_API_KEY) throw new AppError("LLM_NOT_CONFIGURED", "Genie has no language model configured on this server. Search, cart, orders and the MCP server still work.", 503);
  const chain = req.chain?.length ? req.chain : modelChain(env);
  const makeBody = (model: string) => JSON.stringify({
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.contents,
    tools: req.tools.length ? [{ functionDeclarations: req.tools }] : undefined,
    toolConfig: { functionCallingConfig: { mode: req.toolMode ?? "AUTO" } },
    generationConfig: { temperature: 0.2, maxOutputTokens: 4096, thinkingConfig: thinkingConfig(env, model) },
  });
  // Try each model in the chain; on overload (5xx), rate limit (429) or a stalled stream move to the next one.
  // After a full round, wait (honouring Gemini's retryDelay, capped) and go again. Daily-quota exhaustion drops a model.
  // A stream that stalls after text was already shown to the user is not retried (the user would see it twice).
  let model = chain[0];
  let live = [...chain];
  let lastError = "";
  let rateLimited = false;
  const deadline = Date.now() + 100_000;
  const FIRST_BYTE_MS = 30_000;
  const IDLE_MS = 20_000;
  for (let round = 0; round < 5 && live.length; round++) {
    let waitMs = 1000 * 2 ** round;
    for (const m of [...live]) {
      model = m;
      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      signal?.addEventListener("abort", onAbort);
      let timer = setTimeout(() => ctrl.abort(), FIRST_BYTE_MS);
      const parts: GeminiPart[] = [];
      const usage: Usage = { input_tokens: 0, output_tokens: 0 };
      let finishReason: string | undefined;
      let yielded = false;
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: makeBody(m),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          const text = await res.text();
          const quotaId = /"quotaId":\s*"([^"]+)"/.exec(text)?.[1];
          lastError = `Gemini ${res.status} (${m})${quotaId ? ` [${quotaId}]` : ""}: ${text.slice(0, 240)}`;
          if (res.status === 429) rateLimited = true;
          if (![429, 500, 502, 503, 504].includes(res.status)) throw Object.assign(new Error(lastError), { fatal: true });
          if (res.status === 429) {
            if (/PerDay/i.test(text)) live = live.filter((x) => x !== m);
            const delay = /"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(text);
            if (delay) waitMs = Math.max(waitMs, Math.min(30_000, Number(delay[1]) * 1000 + 250));
          }
          continue;
        }
        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        let buf = "";
        for (;;) {
          clearTimeout(timer);
          timer = setTimeout(() => ctrl.abort(), IDLE_MS);
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let idx: number;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line.startsWith("data:")) continue;
            const json = line.slice(5).trim();
            if (!json) continue;
            let chunk: any;
            try {
              chunk = JSON.parse(json);
            } catch {
              continue;
            }
            const cand = chunk.candidates?.[0];
            for (const p of (cand?.content?.parts ?? []) as GeminiPart[]) {
              parts.push(p);
              if (p.text && !p.thought) {
                yielded = true;
                yield { type: "text", text: p.text };
              }
            }
            if (cand?.finishReason) finishReason = cand.finishReason;
            const um = chunk.usageMetadata;
            if (um) {
              usage.input_tokens = um.promptTokenCount ?? usage.input_tokens;
              usage.output_tokens = (um.candidatesTokenCount ?? 0) + (um.thoughtsTokenCount ?? 0);
            }
          }
        }
        yield { type: "done", parts: mergeTextParts(parts), usage, finishReason, model };
        return;
      } catch (e: any) {
        if (e?.fatal || signal?.aborted) throw e;
        lastError = `Gemini stream failed (${m}): ${e?.name === "AbortError" ? "timed out" : e?.message ?? e}`;
        if (yielded) {
          console.error(lastError);
          throw new AppError("LLM_INTERRUPTED", "Genie's reply was cut off by the language model. Please send your message again.", 503);
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }
    if (Date.now() + waitMs > deadline) break;
    await new Promise((r) => setTimeout(r, waitMs));
  }
  console.error(`${lastError || "Gemini unavailable"} (after retries)`);
  if (rateLimited)
    throw new AppError("LLM_RATE_LIMITED", "Genie's language model is at its usage limit right now. Please try again later. Search, cart, orders and the MCP server still work.", 503);
  throw new AppError("LLM_UNAVAILABLE", "Genie's language model is not responding right now. Please try again in a minute.", 503);
}

/** Streaming splits text into many parts; merge adjacent plain-text parts (signatures are kept on their own part). */
function mergeTextParts(parts: GeminiPart[]): GeminiPart[] {
  const out: GeminiPart[] = [];
  for (const p of parts) {
    if (p.thought) continue;
    const last = out[out.length - 1];
    const plain = (x: GeminiPart) => x.text !== undefined && !x.functionCall && !x.thoughtSignature;
    if (last && plain(last) && p.text !== undefined && !p.functionCall && !p.thoughtSignature) last.text += p.text;
    else if (p.text === "" && !p.thoughtSignature && !p.functionCall) continue;
    else out.push({ ...p });
  }
  return out;
}

/** Gemini accepts a subset of JSON Schema; drop keys it rejects. */
export function toGeminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (k === "$schema" || k === "additionalProperties" || k === "$id") continue;
    out[k] = toGeminiSchema(v);
  }
  return out;
}
