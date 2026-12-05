import { handleTranscribeRequest } from "@/lib/transcribe-handler";
import { SAMPLE_TEXT } from "@/lib/sample";
import { describe, expect, it, vi } from "vitest";
import { limiter, silenceConsole, testEnv } from "./helpers";

const SECRET_KEY = "sk-stt-key-should-not-leak";

function audioRequest(file: File, ip = "203.0.113.20", apiKey?: string) {
  const form = new FormData();
  form.set("file", file);
  if (apiKey) form.set("apiKey", apiKey);
  return new Request("https://vocab.local/api/transcribe", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: form,
  });
}

describe("POST /api/transcribe", () => {
  it("returns the canned transcript in demo mode without calling xAI", async () => {
    const fetchImpl = vi.fn();
    const response = await handleTranscribeRequest(
      audioRequest(new File(["not-audio"], "note.mp3", { type: "audio/mpeg" })),
      { env: testEnv({ fixture: true, apiKey: "" }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.fixture).toBe(true);
    expect(body.text).toBe(SAMPLE_TEXT);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("calls live STT in demo mode when a visitor supplies a key", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ text: "Bonjour depuis Grok.", language: "fr" }), { status: 200 }),
    );
    const response = await handleTranscribeRequest(
      audioRequest(new File(["abc"], "episode.mp3", { type: "audio/mpeg" }), "203.0.113.23", SECRET_KEY),
      { env: testEnv({ fixture: true, apiKey: "" }), limiter: limiter(), fetchImpl },
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.fixture).toBe(false);
    expect(body.text).toBe("Bonjour depuis Grok.");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns 503 when fixture is off and no key exists", async () => {
    const fetchImpl = vi.fn();
    const response = await handleTranscribeRequest(
      audioRequest(new File(["abc"], "episode.mp3", { type: "audio/mpeg" })),
      { env: testEnv({ fixture: false, apiKey: "" }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/XAI_API_KEY/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects a non-audio upload", async () => {
    const fetchImpl = vi.fn();
    const response = await handleTranscribeRequest(
      audioRequest(new File(["hello"], "notes.txt", { type: "text/plain" })),
      { env: testEnv({ fixture: false, apiKey: SECRET_KEY }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts the file last to /v1/stt and does not echo the key", async () => {
    const logs = silenceConsole([SECRET_KEY, "AUDIO_BYTES_MARKER"]);
    let seenUrl = "";
    let seenAuth = "";
    let fieldOrder: string[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenAuth = new Headers(init?.headers).get("authorization") ?? "";
      fieldOrder = [...(init?.body as FormData).keys()];
      return new Response(
        JSON.stringify({
          text: "Bonjour. AUDIO_BYTES_MARKER",
          language: "fr",
          duration: 2.5,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    const response = await handleTranscribeRequest(
      audioRequest(new File(["abc"], "episode.mp3", { type: "audio/mpeg" }), "203.0.113.21", SECRET_KEY),
      { env: testEnv({ fixture: false, apiKey: "server-key", maxInputChars: 6000 }), limiter: limiter(), fetchImpl },
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(seenUrl).toBe("https://api.x.ai/v1/stt");
    expect(seenAuth).toBe(`Bearer ${SECRET_KEY}`);
    expect(fieldOrder.at(-1)).toBe("file");
    expect(fieldOrder.slice(0, 3)).toEqual(["model", "format", "language"]);
    expect(body.text).toContain("Bonjour");
    expect(body.language).toBe("fr");
    expect(body.fixture).toBe(false);
    expect(JSON.stringify(body)).not.toContain(SECRET_KEY);
    logs.assertQuiet();
    logs.restore();
  });

  it("does not forward an upstream error body that echoes the key", async () => {
    const logs = silenceConsole([SECRET_KEY]);
    const fetchImpl = vi.fn(async () => new Response(`unauthorized ${SECRET_KEY}`, { status: 401 }));
    const response = await handleTranscribeRequest(
      audioRequest(new File(["abc"], "episode.mp3", { type: "audio/mpeg" }), "203.0.113.22", SECRET_KEY),
      { env: testEnv({ fixture: false, apiKey: "server-key" }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).not.toContain(SECRET_KEY);
    expect(body).toMatch(/rejected/);
    logs.assertQuiet();
    logs.restore();
  });

  it("truncates a transcript to the input cap", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ text: "é".repeat(50), language: "fr" }), { status: 200 }),
    );
    const response = await handleTranscribeRequest(
      audioRequest(new File(["abc"], "episode.wav", { type: "audio/wav" })),
      {
        env: testEnv({ fixture: false, apiKey: "server-key", maxInputChars: 20 }),
        limiter: limiter(),
        fetchImpl,
      },
    );
    const body = await response.json();
    expect(body.truncated).toBe(true);
    expect(body.text).toHaveLength(20);
  });
});
