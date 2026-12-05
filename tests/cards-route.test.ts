import { handleCardsRequest } from "@/lib/cards-handler";
import { buildResponsesBody } from "@/lib/grok";
import { FIXTURE_CARDS } from "@/lib/fixture";
import { describe, expect, it, vi } from "vitest";
import { jsonRequest, limiter, parseEvents, silenceConsole, sseFromCards, testEnv } from "./helpers";

const SECRET_TEXT = "SECRET_TRANSCRIPT_PHRASE_unique";
const SECRET_KEY = "sk-live-key-should-not-leak";

describe("POST /api/cards", () => {
  it("streams fixture cards in demo mode when no key is supplied", async () => {
    const fetchImpl = vi.fn();
    const logs = silenceConsole([SECRET_TEXT]);
    const response = await handleCardsRequest(
      jsonRequest({ text: `Un petit texte. ${SECRET_TEXT}` }),
      { env: testEnv({ fixture: true, apiKey: "" }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const events = parseEvents(await response.text());
    const cards = events.filter((event) => event.event === "card");
    expect(cards).toHaveLength(FIXTURE_CARDS.length);
    expect(events.at(-1)).toMatchObject({ event: "done", data: { fixture: true, count: 6 } });
    expect(fetchImpl).not.toHaveBeenCalled();
    logs.assertQuiet();
    logs.restore();
  });

  it("calls live Grok in demo mode when a visitor supplies a key", async () => {
    const fetchImpl = vi.fn(async () => sseFromCards(FIXTURE_CARDS));
    const response = await handleCardsRequest(
      jsonRequest({ text: "Un extrait de podcast assez long.", apiKey: SECRET_KEY }),
      { env: testEnv({ fixture: true, apiKey: "" }), limiter: limiter(), fetchImpl },
    );
    expect(response.status).toBe(200);
    const events = parseEvents(await response.text());
    expect(events.filter((event) => event.event === "card")).toHaveLength(FIXTURE_CARDS.length);
    expect(events.at(-1)).toMatchObject({
      event: "done",
      data: { fixture: false, count: FIXTURE_CARDS.length, model: "grok-4.7" },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns 503 in demo mode for transcribe-less card requests without any key", async () => {
    const fetchImpl = vi.fn();
    const response = await handleCardsRequest(jsonRequest({ text: "Bonjour, ceci est un essai." }), {
      env: testEnv({ fixture: false, apiKey: "" }),
      limiter: limiter(),
      fetchImpl,
    });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/XAI_API_KEY/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects text over the cap before calling xAI", async () => {
    const fetchImpl = vi.fn();
    const response = await handleCardsRequest(jsonRequest({ text: "é".repeat(21) }), {
      env: testEnv({ fixture: false, apiKey: SECRET_KEY, maxInputChars: 20 }),
      limiter: limiter(),
      fetchImpl,
    });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toMatch(/21 characters/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rate limits per IP", async () => {
    const fetchImpl = vi.fn();
    const bucket = limiter(1);
    const env = testEnv({ fixture: true });
    const first = await handleCardsRequest(jsonRequest({ text: "Bonjour le monde entier." }, "198.51.100.7"), {
      env,
      limiter: bucket,
      fetchImpl,
    });
    expect(first.status).toBe(200);
    await first.text();
    const second = await handleCardsRequest(jsonRequest({ text: "Bonjour le monde entier." }, "198.51.100.7"), {
      env,
      limiter: bucket,
      fetchImpl,
    });
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBeTruthy();
    expect((await second.json()).error).toMatch(/Too many requests/);
    const other = await handleCardsRequest(jsonRequest({ text: "Bonjour le monde entier." }, "198.51.100.8"), {
      env,
      limiter: bucket,
      fetchImpl,
    });
    expect(other.status).toBe(200);
  });

  it("calls the Responses API with structured streaming and hides upstream echoes", async () => {
    const logs = silenceConsole([SECRET_TEXT, SECRET_KEY]);
    let seenUrl = "";
    let seenAuth = "";
    let seenBody = "";
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenAuth = new Headers(init?.headers).get("authorization") ?? "";
      seenBody = String(init?.body);
      return new Response(JSON.stringify({ error: `${SECRET_KEY} leaked ${SECRET_TEXT}` }), { status: 401 });
    });
    const response = await handleCardsRequest(
      jsonRequest({ text: `Texte français avec ${SECRET_TEXT} dedans.`, apiKey: SECRET_KEY }),
      { env: testEnv({ fixture: false, apiKey: "server-key-not-used" }), limiter: limiter(), fetchImpl },
    );
    const body = await response.text();
    expect(seenUrl).toBe("https://api.x.ai/v1/responses");
    expect(seenAuth).toBe(`Bearer ${SECRET_KEY}`);
    expect(seenAuth).not.toContain("server-key-not-used");
    const outbound = JSON.parse(seenBody) as ReturnType<typeof buildResponsesBody>;
    expect(outbound.model).toBe("grok-4.7");
    expect(outbound.stream).toBe(true);
    expect(outbound.store).toBe(false);
    expect(outbound.reasoning.effort).toBe("low");
    expect(outbound.text.format.type).toBe("json_schema");
    expect(outbound.text.format.name).toBe("french_vocab_cards");
    expect(JSON.stringify(outbound.text.format.schema)).toContain("B2");
    expect(seenBody).toContain(SECRET_TEXT);
    expect(seenBody).not.toContain(SECRET_KEY);
    expect(body).not.toContain(SECRET_KEY);
    expect(body).not.toContain(SECRET_TEXT);
    expect(body).toContain("rejected");
    logs.assertQuiet();
    logs.restore();
  });

  it("streams cards parsed from mocked output-text deltas", async () => {
    const fetchImpl = vi.fn(async () => sseFromCards(FIXTURE_CARDS));
    const response = await handleCardsRequest(jsonRequest({ text: "Un extrait de podcast assez long." }), {
      env: testEnv({ fixture: false, apiKey: "server-key" }),
      limiter: limiter(),
      fetchImpl,
    });
    const events = parseEvents(await response.text());
    const cards = events.filter((event) => event.event === "card");
    expect(cards).toHaveLength(FIXTURE_CARDS.length);
    expect(events.at(-1)).toMatchObject({
      event: "done",
      data: { fixture: false, count: FIXTURE_CARDS.length, model: "grok-4.7" },
    });
  });
});
