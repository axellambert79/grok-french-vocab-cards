import { SAMPLE_TEXT } from "@/lib/sample";
import { vocabCardsResponseSchema, type VocabCard } from "@/lib/schema";

const parsed = vocabCardsResponseSchema.parse({
  cards: [
    {
      lemma: "prendre pour argent comptant",
      expression_as_in_text: "prendre pour argent comptant",
      cefr_level: "C1",
      part_of_speech: "expression",
      meaning_zh: "信以为真；不加分辨地相信",
      example_fr: "Je ne prends pas ces rumeurs pour argent comptant.",
      note: "Informal figurative idiom. Means to believe something uncritically.",
    },
    {
      lemma: "porosité",
      expression_as_in_text: "porosité",
      cefr_level: "C2",
      part_of_speech: "noun",
      meaning_zh: "渗透；界限变得模糊",
      example_fr: "La porosité entre le travail et la vie privée fatigue toute l'équipe.",
      note: "Literal sense is physical porosity. In essays it describes blurred boundaries.",
    },
    {
      lemma: "rebattre les cartes",
      expression_as_in_text: "rebattu les cartes",
      cefr_level: "C1",
      part_of_speech: "expression",
      meaning_zh: "重新洗牌；彻底改变格局",
      example_fr: "L'arrivée d'un nouveau directeur a rebattu les cartes.",
      note: "Figurative. Neutral register, common in journalism.",
    },
    {
      lemma: "non-dit",
      expression_as_in_text: "non-dits",
      cefr_level: "C1",
      part_of_speech: "noun",
      meaning_zh: "未说出口的事；心照不宣之处",
      example_fr: "Des années de non-dits ont fini par peser sur leur amitié.",
      note: "Usually plural in this figurative sense.",
    },
    {
      lemma: "au détriment de",
      expression_as_in_text: "au détriment de",
      cefr_level: "B2",
      part_of_speech: "preposition",
      meaning_zh: "以损害……为代价",
      example_fr: "Il a multiplié les projets au détriment de sa santé.",
      note: "Followed by a noun. Slightly formal.",
    },
    {
      lemma: "verser dans",
      expression_as_in_text: "versent dans",
      cefr_level: "C1",
      part_of_speech: "verb",
      meaning_zh: "陷入；滑向（含贬义）",
      example_fr: "Une critique utile ne devrait pas verser dans l'attaque personnelle.",
      note: "Figurative and usually critical.",
    },
  ],
});

export const FIXTURE_CARDS: VocabCard[] = parsed.cards;
export const FIXTURE_TRANSCRIPT = SAMPLE_TEXT;
