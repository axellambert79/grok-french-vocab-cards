# French Vocab Cards

**Live demo:** https://grok-french-vocab-cards.vercel.app (demo mode: canned sample cards; add your own xAI key in the app for live Grok calls)

Paste a French transcript. [Grok](https://docs.x.ai/developers/models) extracts B2–C2 words and expressions and returns study cards with Simplified Chinese meanings, a fresh example sentence, and a short usage note.

It is a small public demo of the xAI API: structured output, streaming, and file transcription. Cards show up one at a time while the model is still writing. You can download them as Anki TSV or CSV, or copy a two-column French / Chinese table.

![French Vocab Cards with sample study cards, export actions, and the two-column table](docs/screenshot.png)

## Why

Reading a French podcast or essay, the words that slow you down are rarely A1 verbs. They are idioms, formal turns, and precise nouns around B2–C2. A card that keeps the dictionary form, the form that actually appeared, a Chinese gloss, and a new example is something you can review later. Grok is a good fit because the API can force that shape and stream it.

## How Grok is used

The text model id comes from `XAI_MODEL`. The default is **`grok-4.7`**, the model the [models guide](https://docs.x.ai/developers/models) recommends for chat and general text. See also the [Grok 4.7 page](https://docs.x.ai/developers/grok-4-7).

Chat Completions is documented as legacy, so extraction calls the [Responses API](https://docs.x.ai/developers/rest-api-reference/inference/responses):

`POST https://api.x.ai/v1/responses`

- **Structured output.** `text.format` is `json_schema` (strict) for one object `{ "cards": [...] }`. The schema is in `lib/schema.ts`. Supported keywords are listed in the [structured outputs guide](https://docs.x.ai/developers/model-capabilities/text/structured-outputs). Each finished card is checked again with Zod before it is shown or exported.
- **Streaming.** `stream: true`. The route reads `response.output_text.delta` events, pulls closed card objects out of the partial JSON, and forwards each valid card as a server-sent event. The browser renders them as they arrive. Reasoning cannot be turned off on `grok-4.7`; the request sets `reasoning.effort` to `low` so a straightforward extraction is not held for a long think. That setting is described in the [reasoning guide](https://docs.x.ai/developers/model-capabilities/text/reasoning).
- **Not stored upstream.** `store` is `false`, so this app asks xAI not to keep the request for later retrieval.
- **Prompt.** `lib/prompt.ts` holds the system prompt and one few-shot pair. The system prompt sets the CEFR cutoff, the field rules (lemma vs. the span in the text, Simplified Chinese gloss, a new French example, empty note when there is nothing to say), and tells the model to treat the transcript as data. The few-shot is a short sentence with two cards. The live transcript is wrapped in `<source>` markers.

The server key is `XAI_API_KEY`. An optional field in the form sends a different key for that request only. It is not written to disk, `localStorage`, or logs. Logs are an allow-list: event name, status, fixture flag, and card count.

### Audio

Speech to text is a documented xAI endpoint, so this app has an optional upload path. It is not a fake client.

- Guide: [Speech to Text](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text)
- Request: `POST https://api.x.ai/v1/stt` as multipart form data
- Model: `XAI_STT_MODEL`, default `grok-voice-transcribe-2.0`
- This app sends `language=fr` and `format=true`, and puts the file last, as the docs require

The transcript is placed in the editor so you can trim it before extraction. The same character cap applies. Live microphone streaming (`wss://api.x.ai/v1/stt`) is documented and is not part of this version.

### Demo mode (`DEMO_FIXTURE`)

Set `DEMO_FIXTURE=true` for a public deployment without a server `XAI_API_KEY`. By default the app serves canned cards and a canned transcript. The UI shows **Demo data — add your own xAI key to run live**.

Each request picks a path in this order:

1. **Visitor key** pasted in the form → live Grok call with that key, even when demo mode is on.
2. **Server `XAI_API_KEY`** and demo mode off → live call with the server key.
3. **Demo mode on** and no key → canned data only.
4. Otherwise → HTTP 503 with a short message.

Visitor keys are sent only with that request. They are not stored or logged. Rate limits and input caps apply on every path. The README screenshot was taken in demo mode without a key.

## Architecture

```mermaid
flowchart TD
  browser[Browser]
  cardsRoute["POST /api/cards"]
  sttRoute["POST /api/transcribe"]
  guards[Length cap and per-IP token bucket]
  fixture[Canned sample]
  responses["POST /v1/responses stream"]
  stt["POST /v1/stt"]
  parser[Partial JSON plus Zod]
  ui[Cards, table, Anki file]

  browser --> cardsRoute
  browser --> sttRoute
  cardsRoute --> guards
  sttRoute --> guards
  guards -->|visitor or server key| responses
  guards -->|demo, no key| fixture
  guards -->|audio + key| stt
  stt -->|transcript JSON| browser
  responses --> parser
  fixture --> parser
  parser -->|SSE card events| ui
```

Next.js App Router serves the page and the two routes. The page is a server component that passes public settings (model id, caps, fixture flag) into a client editor. The API key never goes into that payload.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Faxellambert79%2Fgrok-french-vocab-cards&env=XAI_API_KEY&envDescription=Server-side%20xAI%20API%20key.%20It%20is%20never%20sent%20to%20the%20browser.&envLink=https%3A%2F%2Fconsole.x.ai%2F&project-name=french-vocab-cards&repository-name=grok-french-vocab-cards)

Set `XAI_API_KEY` in the Vercel project. Optional variables are listed in `.env.example` (`XAI_MODEL`, `DEMO_FIXTURE`, limits). Do not prefix the key with `NEXT_PUBLIC_`.

## Local setup

```bash
npm install
cp .env.example .env
```

For local development, set `XAI_API_KEY`, or set `DEMO_FIXTURE=true` and use the demo cards (paste your own key in the form to try a live call without a server key).

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Other scripts: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Limits

| Control | Default | Env |
| --- | --- | --- |
| Transcript length | 6,000 characters (JavaScript string length) | `MAX_INPUT_CHARS` |
| Requests | 8 per 10 minutes per IP, refilled linearly | `RATE_LIMIT_CAPACITY`, `RATE_LIMIT_WINDOW_MS` |
| Audio upload | 15 MB, MP3 / WAV / WebM / OGG / M4A | `MAX_AUDIO_BYTES` |
| Cards per response | 12, enforced by the JSON schema | — |

The rate limiter is an in-memory token bucket in the Node process. Extraction and transcription share it. It resets on cold start and is not shared across instances, so on Vercel it is a courtesy limit for one instance, not a global lock. Requests that fail validation (empty text, over the cap, bad file) do not spend a token. A missing API key does not spend one either.

Over-cap, rate limit, missing key, and upstream failures return a short message. User text and keys are not written to logs. Upstream error bodies are discarded, because they can echo the prompt.

## Tests

Vitest covers the Zod schema, TSV/CSV escaping, the token bucket, the length cap, and both API routes. The xAI `fetch` is mocked. CI does not call the live API.

## License

MIT. See [LICENSE](LICENSE).
