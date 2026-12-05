import type { VocabCard } from "@/lib/schema";

export function frenchColumn(card: VocabCard): string {
  const lemma = card.lemma.trim();
  const expression = card.expression_as_in_text.trim();
  if (expression.toLowerCase() === lemma.toLowerCase()) return lemma;
  return `${lemma} · ${expression}`;
}

export function glossColumn(card: VocabCard): string {
  return `${card.meaning_zh.trim()} ${card.example_fr.trim()}`.replace(/\s+/g, " ").trim();
}

export function toAnkiFields(card: VocabCard): { front: string; back: string } {
  const front = [frenchColumn(card), `${card.cefr_level} · ${card.part_of_speech}`].join("\n");
  const back = [card.meaning_zh.trim(), card.example_fr.trim()];
  if (card.note.trim()) back.push(card.note.trim());
  return { front, back: back.join("\n\n") };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Anki HTML field: no raw tabs or newlines, so one row stays one row. */
export function ankiField(value: string): string {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>").replace(/\t/g, " ");
}

/** RFC 4180 field. */
export function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

const BOM = "\uFEFF";

export function cardsToTsv(cards: VocabCard[]): string {
  const lines = [
    "#separator:tab",
    "#html:true",
    "#notetype:Basic",
    "#deck:French Vocab Cards",
    "#columns:Front\tBack",
  ];
  for (const card of cards) {
    const fields = toAnkiFields(card);
    lines.push(`${ankiField(fields.front)}\t${ankiField(fields.back)}`);
  }
  return `${BOM}${lines.join("\n")}\n`;
}

export function cardsToCsv(cards: VocabCard[]): string {
  const lines = [
    "#separator:comma",
    "#html:true",
    "#notetype:Basic",
    "#deck:French Vocab Cards",
    "Front,Back",
  ];
  for (const card of cards) {
    const fields = toAnkiFields(card);
    lines.push(`${csvField(ankiField(fields.front))},${csvField(ankiField(fields.back))}`);
  }
  return `${BOM}${lines.join("\n")}\n`;
}

export function cardsToCopyTable(cards: VocabCard[]): string {
  const lines = ["French\tChinese meaning + example"];
  for (const card of cards) {
    lines.push(`${plainCell(frenchColumn(card))}\t${plainCell(glossColumn(card))}`);
  }
  return lines.join("\n");
}

function plainCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, " ").trim();
}
