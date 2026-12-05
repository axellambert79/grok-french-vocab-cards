import type { AppEnv } from "@/lib/config";
import { sttResponseSchema } from "@/lib/schema";
import { GrokRequestError } from "@/lib/grok";
import { safeAudioFilename } from "@/lib/audio";

/**
 * File transcription.
 * Docs: https://docs.x.ai/developers/model-capabilities/audio/speech-to-text
 * POST https://api.x.ai/v1/stt
 * The file field must be last in the multipart body.
 */
export async function transcribeFrenchAudio(args: {
  file: Blob;
  filename: string;
  env: AppEnv;
  apiKey: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): Promise<{ text: string; language?: string; duration?: number }> {
  const fetchImpl = args.fetchImpl ?? fetch;
  const form = new FormData();
  form.append("model", args.env.sttModel);
  form.append("format", "true");
  form.append("language", "fr");
  form.append("file", args.file, safeAudioFilename(args.filename));

  let response: Response;
  try {
    response = await fetchImpl(`${args.env.baseUrl}/stt`, {
      method: "POST",
      headers: { Authorization: `Bearer ${args.apiKey}` },
      body: form,
      signal: args.signal,
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw error;
    }
    throw new GrokRequestError(502, "network");
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new GrokRequestError(response.status);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GrokRequestError(502);
  }
  const parsed = sttResponseSchema.safeParse(payload);
  if (!parsed.success || !parsed.data.text.trim()) {
    throw new GrokRequestError(502);
  }
  return {
    text: parsed.data.text,
    language: parsed.data.language,
    duration: parsed.data.duration,
  };
}
