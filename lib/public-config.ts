export type PublicConfig = {
  model: string;
  sttModel: string;
  fixture: boolean;
  maxInputChars: number;
  maxAudioBytes: number;
  rateLimitCapacity: number;
  rateLimitWindowMs: number;
};

export type EnvSource = Record<string, string | undefined>;

export const DEFAULT_MODEL = "grok-4.7";
export const DEFAULT_STT_MODEL = "grok-voice-transcribe-2.0";
export const DEFAULT_MAX_INPUT_CHARS = 6000;
export const DEFAULT_MAX_AUDIO_BYTES = 15 * 1024 * 1024;
export const DEFAULT_RATE_LIMIT_CAPACITY = 8;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function flag(value: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes((value ?? "").trim().toLowerCase());
}

function integer(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!value?.trim()) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

/** Values the browser is allowed to see. Never reads XAI_API_KEY. */
export function readPublicConfig(source: EnvSource = process.env): PublicConfig {
  const model = source.XAI_MODEL?.trim() || DEFAULT_MODEL;
  const sttModel = source.XAI_STT_MODEL?.trim() || DEFAULT_STT_MODEL;
  return {
    model,
    sttModel,
    fixture: flag(source.DEMO_FIXTURE),
    maxInputChars: integer(source.MAX_INPUT_CHARS, DEFAULT_MAX_INPUT_CHARS, 200, 20_000),
    maxAudioBytes: integer(
      source.MAX_AUDIO_BYTES,
      DEFAULT_MAX_AUDIO_BYTES,
      100_000,
      25 * 1024 * 1024,
    ),
    rateLimitCapacity: integer(source.RATE_LIMIT_CAPACITY, DEFAULT_RATE_LIMIT_CAPACITY, 1, 100),
    rateLimitWindowMs: integer(
      source.RATE_LIMIT_WINDOW_MS,
      DEFAULT_RATE_LIMIT_WINDOW_MS,
      1_000,
      24 * 60 * 60 * 1000,
    ),
  };
}
