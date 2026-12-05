import type { AppEnv } from "@/lib/config";
import { readEnv } from "@/lib/config";
import { FIXTURE_CARDS } from "@/lib/fixture";
import { publicGrokMessage, streamVocabCards } from "@/lib/grok";
import { isAbortError, jsonError, requestSignal } from "@/lib/http";
import { validateTranscript } from "@/lib/input";
import { clientIp } from "@/lib/ip";
import { logInfo } from "@/lib/logger";
import { getRateLimiter, type RateLimiter } from "@/lib/rate-limit";
import { cardsRequestSchema } from "@/lib/schema";
import { formatRetry } from "@/lib/format";
import { modeUsesFixture, resolveRequestMode } from "@/lib/request-mode";
import { formatSse, SSE_HEADERS } from "@/lib/sse";

export type HandlerDeps = {
  env?: AppEnv;
  limiter?: RateLimiter;
  fetchImpl?: typeof fetch;
};

export async function handleCardsRequest(request: Request, deps: HandlerDeps = {}): Promise<Response> {
  const env = deps.env ?? readEnv();
  const limiter = deps.limiter ?? getRateLimiter();
  const fetchImpl = deps.fetchImpl ?? fetch;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > env.maxInputChars + 8_000) {
    return jsonError(413, "Request body is too large.");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return jsonError(400, "Send a JSON body with a text field.");
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError(400, "The request body is not valid JSON.");
  }

  const parsed = cardsRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError(400, "Send a JSON object with a text string.");
  }

  const lengthError = validateTranscript(parsed.data.text, env.maxInputChars);
  if (lengthError) return jsonError(400, lengthError);

  const modeResult = resolveRequestMode(parsed.data.apiKey, env);
  if (!modeResult.ok) return jsonError(modeResult.status, modeResult.error);
  const mode = modeResult.mode;
  if (mode.kind === "unavailable") {
    return jsonError(mode.status, mode.message);
  }

  const limit = limiter.take(clientIp(request));
  if (!limit.ok) {
    logInfo("cards_rate_limited", { status: 429 });
    return jsonError(
      429,
      `Too many requests from this network. Try again in ${formatRetry(limit.retryAfterMs)}.`,
      { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) },
    );
  }

  logInfo("cards_request", { status: 200, fixture: modeUsesFixture(mode) });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(formatSse(event, data)));
      };
      const timed = requestSignal(request.signal, 55_000);
      const signal = timed.signal;
      try {
        const useFixture = mode.kind === "fixture";
        send("status", { phase: "streaming", fixture: useFixture, model: env.model });
        if (mode.kind === "fixture") {
          for (const card of FIXTURE_CARDS) {
            if (env.fixtureDelayMs > 0) await delay(env.fixtureDelayMs, signal);
            send("card", card);
          }
          send("done", { count: FIXTURE_CARDS.length, fixture: true, model: env.model });
          return;
        }
        const result = await streamVocabCards({
          text: parsed.data.text.trim(),
          env,
          apiKey: mode.apiKey,
          fetchImpl,
          signal,
          onCard: (card) => send("card", card),
        });
        send("done", { count: result.count, fixture: false, model: env.model });
      } catch (error) {
        if (request.signal.aborted) return;
        const status = error instanceof Error && "status" in error ? Number(error.status) : 500;
        logInfo("cards_error", { status: Number.isFinite(status) ? status : 500 });
        if (isAbortError(error) && !request.signal.aborted) {
          send("error", { message: "The request timed out. Try a shorter passage." });
          return;
        }
        send("error", { message: publicGrokMessage(error) });
      } finally {
        timed.cancel();
        try {
          controller.close();
        } catch {
          // The client may already have closed the stream.
        }
      }
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
