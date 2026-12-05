import type { AppEnv } from "@/lib/config";
import { createRateLimiter } from "@/lib/rate-limit";
import { FIXTURE_CARDS } from "@/lib/fixture";
import { vi } from "vitest";

export function testEnv(overrides: Partial<AppEnv> = {}): AppEnv {
  return {
    apiKey: "",
    model: "grok-4.7",
    sttModel: "grok-voice-transcribe-2.0",
    baseUrl: "https://api.x.ai/v1",
    fixture: true,
    maxInputChars: 6000,
    maxAudioBytes: 15 * 1024 * 1024,
    fixtureDelayMs: 0,
    maxOutputTokens: 4096,
    rateLimitCapacity: 8,
    rateLimitWindowMs: 600_000,
    ...overrides,
  };
}

export function limiter(capacity = 8) {
  return createRateLimiter({ capacity, windowMs: 60_000 });
}

export function jsonRequest(body: unknown, ip = "203.0.113.10") {
  return new Request("https://vocab.local/api/cards", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

export function sseFromCards(cards: unknown) {
  const json = JSON.stringify({ cards });
  const parts: string[] = [];
  for (let index = 0; index < json.length; index += 13) {
    const delta = json.slice(index, index + 13);
    parts.push(`data: ${JSON.stringify({ type: "response.output_text.delta", delta })}\n\n`);
  }
  parts.push(`data: ${JSON.stringify({ type: "response.output_text.done", text: json })}\n\n`);
  parts.push("data: [DONE]\n\n");
  return new Response(streamOf(parts.join("")), {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

export function streamOf(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const step = 17;
      for (let index = 0; index < bytes.length; index += step) {
        controller.enqueue(bytes.slice(index, index + step));
      }
      controller.close();
    },
  });
}

export function parseEvents(body: string) {
  return body
    .split("\n\n")
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const event = block.match(/^event: (.+)$/m)?.[1] ?? "message";
      const dataLine = block
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""))
        .join("\n");
      return { event, data: dataLine ? (JSON.parse(dataLine) as unknown) : null };
    });
}

export function silenceConsole(secrets: string[]) {
  const methods = ["info", "log", "warn", "error"] as const;
  const spies = methods.map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
  return {
    assertQuiet() {
      const dump = spies.flatMap((spy) => spy.mock.calls.map((call) => call.map(String).join(" "))).join("\n");
      for (const secret of secrets) {
        if (dump.includes(secret)) {
          throw new Error(`log contained a secret: ${secret.slice(0, 12)}…`);
        }
      }
    },
    restore() {
      for (const spy of spies) spy.mockRestore();
    },
  };
}

export const sampleCards = FIXTURE_CARDS;
