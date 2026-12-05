import type { AppEnv } from "@/lib/config";
import { resolveApiKey } from "@/lib/config";

export const MISSING_KEY_MESSAGE =
  "No xAI API key is configured. Set XAI_API_KEY on the server, or paste a key for this request.";

export type RequestMode =
  | { kind: "live"; apiKey: string }
  | { kind: "fixture" }
  | { kind: "unavailable"; status: 503; message: string };

/**
 * Per-request API mode (highest priority first):
 * 1. Visitor key -> live Grok, even when DEMO_FIXTURE=true
 * 2. Server key with fixture off -> live
 * 3. Fixture on -> canned demo data
 * 4. Otherwise -> 503
 */
export function resolveRequestMode(
  provided: string | undefined,
  env: AppEnv,
): { ok: true; mode: RequestMode } | { ok: false; status: 400; error: string } {
  const pasted = provided?.trim() ?? "";
  if (pasted) {
    const resolved = resolveApiKey(provided, "");
    if (!resolved.ok) return { ok: false, status: 400, error: resolved.error };
    return { ok: true, mode: { kind: "live", apiKey: resolved.key } };
  }
  if (env.apiKey && !env.fixture) {
    return { ok: true, mode: { kind: "live", apiKey: env.apiKey } };
  }
  if (env.fixture) {
    return { ok: true, mode: { kind: "fixture" } };
  }
  return {
    ok: true,
    mode: { kind: "unavailable", status: 503, message: MISSING_KEY_MESSAGE },
  };
}

export function modeUsesFixture(mode: RequestMode): boolean {
  return mode.kind === "fixture";
}