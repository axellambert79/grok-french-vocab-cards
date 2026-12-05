import { z } from "zod";

export const CEFR_LEVELS = ["B2", "C1", "C2"] as const;

const trimmed = (max: number) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(1).max(max));

export const vocabCardSchema = z.strictObject({
  lemma: trimmed(120),
  expression_as_in_text: trimmed(200),
  cefr_level: z.enum(CEFR_LEVELS),
  part_of_speech: trimmed(40),
  meaning_zh: trimmed(200),
  example_fr: trimmed(400),
  note: z
    .string()
    .max(240)
    .optional()
    .transform((value) => (value ?? "").trim()),
});

export const vocabCardsResponseSchema = z.strictObject({
  cards: z.array(vocabCardSchema).max(12),
});

export const cardsRequestSchema = z.strictObject({
  text: z.string(),
  apiKey: z.string().optional(),
});

export const sttResponseSchema = z.object({
  text: z.string(),
  language: z.string().optional(),
  duration: z.number().optional(),
});

export type VocabCard = z.infer<typeof vocabCardSchema>;
export type VocabCardsResponse = z.infer<typeof vocabCardsResponseSchema>;

/**
 * JSON Schema sent as Responses API `text.format`.
 * Draft 2020-12 subset documented at
 * https://docs.x.ai/developers/model-capabilities/text/structured-outputs
 *
 * `note` is required so the model always emits the key. An empty string means
 * there is no usage note. Zod still accepts a missing note.
 */
export const VOCAB_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["cards"],
  properties: {
    cards: {
      type: "array",
      maxItems: 12,
      description: "B2–C2 study cards found in the source text, most useful first.",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "lemma",
          "expression_as_in_text",
          "cefr_level",
          "part_of_speech",
          "meaning_zh",
          "example_fr",
          "note",
        ],
        properties: {
          lemma: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Dictionary form: infinitive, masculine singular, or the set expression.",
          },
          expression_as_in_text: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "The exact span as it appears in the source text.",
          },
          cefr_level: {
            type: "string",
            enum: ["B2", "C1", "C2"],
            description: "CEFR level. Only B2, C1, or C2.",
          },
          part_of_speech: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "Short English label such as noun, verb, adjective, or expression.",
          },
          meaning_zh: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Concise Simplified Chinese gloss. No French and no pinyin.",
          },
          example_fr: {
            type: "string",
            minLength: 1,
            maxLength: 400,
            description: "One new natural French sentence, not copied from the source.",
          },
          note: {
            type: "string",
            maxLength: 240,
            description: "Short English usage or register note. Empty string if none.",
          },
        },
      },
    },
  },
} as const;
