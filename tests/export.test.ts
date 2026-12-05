import {
  ankiField,
  cardsToCopyTable,
  cardsToCsv,
  cardsToTsv,
  csvField,
} from "@/lib/export";
import type { VocabCard } from "@/lib/schema";
import { describe, expect, it } from "vitest";

const card: VocabCard = {
  lemma: "l'éponge",
  expression_as_in_text: "jeter l'éponge",
  cefr_level: "C1",
  part_of_speech: "expression",
  meaning_zh: '他说"你好"',
  example_fr: "Bonjour, tout le monde.\nDeuxième ligne.",
  note: "tab\there <b>",
};

describe("Anki export", () => {
  it("escapes CSV fields per RFC 4180", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField('say "hi", friend')).toBe('"say ""hi"", friend"');
    expect(csvField("a\nb")).toBe('"a\nb"');
  });

  it("turns tabs and newlines into Anki-safe HTML", () => {
    expect(ankiField('a<b>\t"c"\n')).toBe("a&lt;b&gt; &quot;c&quot;<br>");
  });

  it("writes a UTF-8 TSV with one tab separator per card", () => {
    const tsv = cardsToTsv([card]);
    expect(tsv.charCodeAt(0)).toBe(0xfeff);
    expect(tsv).toContain("#separator:tab");
    expect(tsv).toContain("#html:true");
    expect(tsv).toContain("你好");
    const dataLine = tsv
      .replace(/^\uFEFF/, "")
      .split("\n")
      .find((line) => line && !line.startsWith("#"));
    expect(dataLine?.split("\t")).toHaveLength(2);
    expect(dataLine).toContain("&lt;b&gt;");
    expect(dataLine).toContain("<br>");
    expect(dataLine).toContain("l'éponge");
    expect(dataLine).not.toContain("\t\t");
  });

  it("quotes CSV fields that contain commas", () => {
    const csv = cardsToCsv([card]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("#separator:comma");
    expect(csv).toContain('"');
    expect(csv).toContain("Bonjour, tout le monde.");
    expect(csv).toContain("他说&quot;你好&quot;");
  });

  it("copies a two-column table without raw newlines inside a cell", () => {
    const table = cardsToCopyTable([card]);
    const [header, row] = table.split("\n");
    expect(header).toBe("French\tChinese meaning + example");
    expect(row?.split("\t")).toHaveLength(2);
    expect(row).toContain("l'éponge · jeter l'éponge");
    expect(row).toContain("他说\"你好\"");
    expect(row).not.toContain("\n");
  });
});
