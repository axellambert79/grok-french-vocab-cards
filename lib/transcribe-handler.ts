import { validateAudioFile } from "@/lib/audio";
import type { AppEnv } from "@/lib/config";
import { readEnv } from "@/lib/config";
import { FIXTURE_TRANSCRIPT } from "@/lib/fixture";
import { publicGrokMessage } from "@/lib/grok";
import { jsonError, requestSignal } from "@/lib/http";
import { capText } from "@/lib/input";
import { clientIp } from "@/lib/ip";
import { logInfo } from "@/lib/logger";
import { formatRetry } from "@/lib/format";
import { getRateLimiter, type RateLimiter } from "@/lib/rate-limit";
import { modeUsesFixture, resolveRequestMode } from "@/lib/request-mode";
import { transcribeFrenchAudio } from "@/lib/transcribe";

export type HandlerDeps = {
  env?: AppEnv;
  limiter?: RateLimiter;
  fetchImpl?: typeof fetch;
};

export async function handleTranscribeRequest(
  request: Request,
  deps: HandlerDeps = {},
): Promise<Response> {
  const env = deps.env ?? readEnv();
  const limiter = deps.limiter ?? getRateLimiter();
  const fetchImpl = deps.fetchImpl ?? fetch;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Send the audio file as multipart form data.");
  }

  const uploaded = form.get("file");
  if (!(uploaded instanceof File)) {
    return jsonError(400, "Choose an audio file to transcribe.");
  }

  const fileError = validateAudioFile(uploaded, env.maxAudioBytes);
  if (fileError) return jsonError(400, fileError);

  const rawKey = form.get("apiKey");
  const provided = typeof rawKey === "string" ? rawKey : undefined;
  const modeResult = resolveRequestMode(provided, env);
  if (!modeResult.ok) return jsonError(modeResult.status, modeResult.error);
  const mode = modeResult.mode;
  if (mode.kind === "unavailable") {
    return jsonError(mode.status, mode.message);
  }

  const limit = limiter.take(clientIp(request));
  if (!limit.ok) {
    logInfo("transcribe_rate_limited", { status: 429 });
    return jsonError(
      429,
      `Too many requests from this network. Try again in ${formatRetry(limit.retryAfterMs)}.`,
      { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) },
    );
  }

  logInfo("transcribe_request", { status: 200, fixture: modeUsesFixture(mode) });

  if (mode.kind === "fixture") {
    const capped = capText(FIXTURE_TRANSCRIPT, env.maxInputChars);
    return Response.json(
      {
        text: capped.text,
        truncated: capped.truncated,
        language: "fr",
        fixture: true,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const timed = requestSignal(request.signal, 55_000);
  try {
    const result = await transcribeFrenchAudio({
      file: uploaded,
      filename: uploaded.name,
      env,
      apiKey: mode.apiKey,
      fetchImpl,
      signal: timed.signal,
    });
    const capped = capText(result.text, env.maxInputChars);
    return Response.json(
      {
        text: capped.text,
        truncated: capped.truncated,
        language: result.language,
        duration: result.duration,
        fixture: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number(error.status) : 502;
    logInfo("transcribe_error", { status: Number.isFinite(status) ? status : 502 });
    if (error instanceof Error && error.name === "TimeoutError") {
      return jsonError(504, "Transcription timed out. Try a shorter recording.");
    }
    return jsonError(502, publicGrokMessage(error));
  } finally {
    timed.cancel();
  }
}
