import { readPublicConfig, type EnvSource, type PublicConfig } from "@/lib/public-config";

export type AppEnv = PublicConfig & {
  apiKey: string;
  baseUrl: string;
  fixtureDelayMs: number;
  maxOutputTokens: number;
};

const DEFAULT_BASE_URL = "https://api.x.ai/v1";

function baseUrl(value: string | undefined): string {
  if (!value?.trim()) return DEFAULT_BASE_URL;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return DEFAULT_BASE_URL;
    const path = url.pathname.replace(/\/$/, "");
    return `${url.origin}${path}`;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

function integer(value: string | undefined, fallback: number, min: number, max: number): number {
  if (!value?.trim()) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function readEnv(source: EnvSource = process.env): AppEnv {
  return {
    ...readPublicConfig(source),
    apiKey: (source.XAI_API_KEY ?? "").trim(),
    baseUrl: baseUrl(source.XAI_BASE_URL),
    fixtureDelayMs: integer(source.FIXTURE_STREAM_DELAY_MS, 160, 0, 5_000),
    maxOutputTokens: integer(source.XAI_MAX_OUTPUT_TOKENS, 4096, 256, 16_000),
  };
}

export function resolveApiKey(
  provided: string | undefined,
  serverKey: string,
): { ok: true; key: string } | { ok: false; error: string } {
  const pasted = provided?.trim() ?? "";
  if (pasted) {
    if (pasted.length > 300 || /[\r\n]/.test(pasted)) {
      return { ok: false, error: "The API key field is not valid." };
    }
    return { ok: true, key: pasted };
  }
  return { ok: true, key: serverKey.trim() };
}
