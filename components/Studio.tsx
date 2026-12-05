"use client";

import { CardList } from "@/components/CardList";
import { ExportBar } from "@/components/ExportBar";
import { StudyTable } from "@/components/StudyTable";
import { validateAudioFile } from "@/lib/audio";
import { formatBytes } from "@/lib/format";
import { validateTranscript } from "@/lib/input";
import type { PublicConfig } from "@/lib/public-config";
import { SAMPLE_TEXT } from "@/lib/sample";
import { vocabCardSchema, type VocabCard } from "@/lib/schema";
import { readSse } from "@/lib/sse";
import { useRef, useState } from "react";

type Phase = "idle" | "streaming" | "done" | "error";

export function Studio({ config }: { config: PublicConfig }) {
  const [text, setText] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [usedFixture, setUsedFixture] = useState(false);
  const [modelUsed, setModelUsed] = useState(config.model);
  const [audioName, setAudioName] = useState("");
  const [transcribeNote, setTranscribeNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  const lengthError = text.length > config.maxInputChars ? validateTranscript(text, config.maxInputChars) : null;
  const streaming = phase === "streaming";

  function updateText(value: string) {
    const hardCap = config.maxInputChars + 1000;
    setText(value.length > hardCap ? value.slice(0, hardCap) : value);
  }

  async function extract() {
    if (busy.current) return;
    const problem = validateTranscript(text, config.maxInputChars);
    if (problem) {
      setPhase("error");
      setMessage(problem);
      return;
    }
    busy.current = true;
    setPhase("streaming");
    setMessage("");
    setCards([]);
    setUsedFixture(false);
    try {
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, apiKey: apiKey.trim() || undefined }),
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || contentType.includes("application/json")) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setPhase("error");
        setMessage(payload?.error || `Request failed (${response.status}).`);
        return;
      }
      if (!response.body) {
        setPhase("error");
        setMessage("The response had no stream.");
        return;
      }
      let finished: Phase = "streaming";
      for await (const event of readSse(response.body)) {
        let data: unknown;
        try {
          data = JSON.parse(event.data);
        } catch {
          continue;
        }
        if (event.event === "card") {
          const card = vocabCardSchema.safeParse(data);
          if (card.success) setCards((current) => [...current, card.data]);
        } else if (event.event === "done" && isRecord(data)) {
          setUsedFixture(data.fixture === true);
          if (typeof data.model === "string") setModelUsed(data.model);
          if (finished !== "error") finished = "done";
        } else if (event.event === "error" && isRecord(data) && typeof data.message === "string") {
          finished = "error";
          setMessage(data.message);
        }
      }
      if (finished === "streaming") {
        setPhase("error");
        setMessage("The stream ended before Grok finished.");
      } else {
        setPhase(finished);
      }
    } catch {
      setPhase("error");
      setMessage("The connection stopped before the cards finished. Nothing was stored.");
    } finally {
      busy.current = false;
    }
  }

  async function transcribe() {
    if (busy.current) return;
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setTranscribeNote("Choose an audio file first.");
      return;
    }
    const problem = validateAudioFile(file, config.maxAudioBytes);
    if (problem) {
      setTranscribeNote(problem);
      return;
    }
    busy.current = true;
    setTranscribeNote("Transcribing…");
    try {
      const form = new FormData();
      form.set("file", file);
      if (apiKey.trim()) form.set("apiKey", apiKey.trim());
      const response = await fetch("/api/transcribe", { method: "POST", body: form });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        text?: string;
        truncated?: boolean;
        fixture?: boolean;
        duration?: number;
      } | null;
      if (!response.ok || !payload?.text) {
        setTranscribeNote(payload?.error || `Transcription failed (${response.status}).`);
        return;
      }
      updateText(payload.text);
      const bits = [
        payload.fixture
          ? "Demo transcript inserted. Add your xAI key above to transcribe live."
          : `Live transcript from ${config.sttModel}. The audio file was not stored.`,
      ];
      if (typeof payload.duration === "number") bits.push(`${payload.duration.toFixed(1)}s`);
      if (payload.truncated) bits.push("Cut to the character limit.");
      setTranscribeNote(bits.join(" "));
    } catch {
      setTranscribeNote("The connection stopped during transcription. Nothing was stored.");
    } finally {
      busy.current = false;
    }
  }

  const status =
    phase === "streaming"
      ? apiKey.trim()
        ? `Calling live Grok (${config.model})…`
        : config.fixture
          ? "Loading demo cards…"
          : `Extracting cards with ${config.model}…`
      : phase === "done" && usedFixture
        ? "Demo data — no live Grok call."
        : phase === "done"
          ? `Live cards from ${modelUsed}.`
          : "";

  const showDemoKeyBanner = config.fixture && !apiKey.trim();

  return (
    <div>
      <form
        className="rounded-3xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(30,26,22,0.04)] sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void extract();
        }}
      >
        <label htmlFor="transcript" className="font-serif text-xl">
          Transcript
        </label>
        <textarea
          id="transcript"
          value={text}
          onChange={(event) => updateText(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              void extract();
            }
          }}
          rows={8}
          spellCheck={false}
          placeholder="Paste French from a podcast, article, or lecture."
          aria-describedby="transcript-count"
          className="mt-3 w-full resize-y rounded-2xl border border-line bg-paper/60 px-4 py-3 text-base leading-relaxed outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p id="transcript-count" className={lengthError ? "text-[var(--c2)]" : "text-muted"}>
            {text.length.toLocaleString("en-US")} / {config.maxInputChars.toLocaleString("en-US")}
          </p>
          <button
            type="button"
            className="text-sm font-semibold text-teal underline decoration-line underline-offset-4"
            onClick={() => updateText(SAMPLE_TEXT)}
          >
            Try the sample transcript
          </button>
        </div>
        {lengthError ? (
          <p role="alert" className="mt-2 text-sm text-[var(--c2)]">
            {lengthError}
          </p>
        ) : null}

        <div className="mt-4 rounded-2xl border border-line px-4 py-3">
          {showDemoKeyBanner ? (
            <p className="text-sm font-semibold text-ink">
              Demo data — add your own xAI key to run live Grok calls on your text.
            </p>
          ) : (
            <p className="text-sm font-semibold text-ink">Your xAI API key for this request</p>
          )}
          <label htmlFor="api-key" className="mt-2 block text-sm text-muted">
            Sent only with this browser session&apos;s requests. Never stored or logged.
            {config.fixture ? " Required for live extraction when demo mode is on." : " Optional if the server has a key."}
          </label>
          <input
            id="api-key"
            type="password"
            value={apiKey}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setApiKey(event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm outline-none"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" className="button-primary" disabled={streaming || Boolean(lengthError) || !text.trim()}>
            {streaming ? "Extracting…" : config.fixture && !apiKey.trim() ? "Show demo cards" : "Extract cards"}
          </button>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setText("");
              setCards([]);
              setPhase("idle");
              setMessage("");
              setTranscribeNote("");
            }}
          >
            Clear
          </button>
          {status ? <p className="text-sm text-muted">{status}</p> : null}
        </div>
        {message ? (
          <p role="alert" className="mt-3 text-sm text-[var(--c2)]">
            {message}
          </p>
        ) : null}
      </form>

      <section className="mt-4 rounded-3xl border border-line bg-card/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl">Transcribe audio</h2>
          <p className="text-sm text-muted">Optional · {config.sttModel}</p>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          MP3, WAV, WebM, OGG, or M4A, up to {formatBytes(config.maxAudioBytes)}. French formatting
          is requested. The file is sent for transcription and is not stored.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".mp3,.wav,.webm,.ogg,.m4a,audio/*,video/webm"
            aria-label="Audio file"
            onChange={(event) => setAudioName(event.target.files?.[0]?.name ?? "")}
            className="max-w-full text-sm file:mr-3 file:rounded-full file:border file:border-line file:bg-card file:px-3 file:py-1.5 file:text-sm file:font-semibold"
          />
          <button type="button" className="button-secondary" disabled={streaming} onClick={() => void transcribe()}>
            Transcribe
          </button>
        </div>
        {audioName ? <p className="mt-2 text-sm text-muted">{audioName}</p> : null}
        {transcribeNote ? <p className="mt-2 text-sm text-ink">{transcribeNote}</p> : null}
      </section>

      <p className="sr-only" aria-live="polite">
        {status || message}
      </p>
      <CardList cards={cards} streaming={streaming} />
      <ExportBar cards={cards} />
      <StudyTable cards={cards} />
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
