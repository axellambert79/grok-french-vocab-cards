import type { AppEnv } from "@/lib/config";
import { CardStreamParser } from "@/lib/partial-json";
import { buildResponsesInput } from "@/lib/prompt";
import { VOCAB_JSON_SCHEMA, vocabCardsResponseSchema, type VocabCard } from "@/lib/schema";
import { readSse } from "@/lib/sse";

/**
 * xAI Responses API
 * - Model: https://docs.x.ai/developers/grok-4-7
 * - Structured output: https://docs.x.ai/developers/model-capabilities/text/structured-outputs
 * - Streaming: https://docs.x.ai/developers/model-capabilities/text/reasoning
 * - Create response: https://docs.x.ai/developers/rest-api-reference/inference/responses
 *
 * Chat Completions is documented as legacy. This app uses POST /v1/responses
 * with text.format json_schema and stream=true. Reasoning stays on (it cannot
 * be disabled for grok-4.7) at effort "low" so cards start sooner.
 * store is false so this request is not kept for later retrieval.
 */

export class GrokRequestError extends Error {
  readonly status: number;
  readonly kind: "http" | "network";

  constructor(status: number, kind: "http" | "network" = "http") {
    super("grok_request_failed");
    this.name = "GrokRequestError";
    this.status = status;
    this.kind = kind;
  }
}

export class SchemaMismatchError extends Error {
  constructor() {
    super("schema_mismatch");
    this.name = "SchemaMismatchError";
  }
}

export function buildResponsesBody(args: {
  model: string;
  text: string;
  maxOutputTokens: number;
}) {
  return {
    model: args.model,
    store: false,
    stream: true,
    max_output_tokens: args.maxOutputTokens,
    reasoning: { effort: "low" as const },
    prompt_cache_key: "french-vocab-cards-v1",
    text: {
      format: {
        type: "json_schema" as const,
        name: "french_vocab_cards",
        strict: true,
        schema: VOCAB_JSON_SCHEMA,
      },
    },
    input: buildResponsesInput(args.text),
  };
}

export function publicGrokMessage(error: unknown): string {
  if (error instanceof SchemaMismatchError) {
    return "Grok returned cards that did not match the schema. Try a shorter passage.";
  }
  if (error instanceof GrokRequestError) {
    if (error.kind === "network") return "Could not reach the xAI API.";
    if (error.status === 401 || error.status === 403) {
      return "The xAI API key was rejected. Check the server key or the key you pasted.";
    }
    if (error.status === 404) return "That model id was not found. Check XAI_MODEL.";
    if (error.status === 429) return "Grok rate-limited this request. Wait a moment and try again.";
    return `Grok could not complete this request (HTTP ${error.status}).`;
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return "The request timed out. Try a shorter passage.";
  }
  return "Something went wrong before any cards were stored. Nothing was stored.";
}

type StreamArgs = {
  text: string;
  env: AppEnv;
  apiKey: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  onCard: (card: VocabCard) => void;
};

export async function streamVocabCards(args: StreamArgs): Promise<{ count: number }> {
  const fetchImpl = args.fetchImpl ?? fetch;
  const body = buildResponsesBody({
    model: args.env.model,
    text: args.text,
    maxOutputTokens: args.env.maxOutputTokens,
  });

  let response: Response;
  try {
    response = await fetchImpl(`${args.env.baseUrl}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: args.signal,
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw error;
    }
    throw new GrokRequestError(502, "network");
  }

  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => undefined);
    throw new GrokRequestError(response.status);
  }

  const parser = new CardStreamParser();
  let raw = "";
  let doneText = "";

  for await (const message of readSse(response.body)) {
    if (message.data === "[DONE]") break;
    let payload: unknown;
    try {
      payload = JSON.parse(message.data);
    } catch {
      continue;
    }
    if (!payload || typeof payload !== "object") continue;
    const record = payload as Record<string, unknown>;
    const type = typeof record.type === "string" ? record.type : "";
    if (type === "error" || type === "response.failed") {
      throw new GrokRequestError(502);
    }
    if (type === "response.output_text.delta" && typeof record.delta === "string") {
      raw += record.delta;
      for (const card of parser.push(record.delta)) args.onCard(card);
    } else if (type === "response.output_text.done" && typeof record.text === "string") {
      doneText = record.text;
    }
  }

  if (!raw && doneText) {
    raw = doneText;
    for (const card of parser.push(doneText)) args.onCard(card);
  }

  const finalRaw = doneText || raw;
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(finalRaw);
  } catch {
    throw new SchemaMismatchError();
  }
  const final = vocabCardsResponseSchema.safeParse(parsedJson);
  if (!final.success) throw new SchemaMismatchError();

  for (const card of final.data.cards.slice(parser.emittedCount)) {
    args.onCard(card);
  }
  return { count: final.data.cards.length };
}
