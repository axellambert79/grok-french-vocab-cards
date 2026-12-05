import { CardStreamParser } from "@/lib/partial-json";
import { FIXTURE_CARDS } from "@/lib/fixture";
import { describe, expect, it } from "vitest";

describe("streaming card parser", () => {
  it("emits a card only after its object is complete", () => {
    const json = JSON.stringify({ cards: FIXTURE_CARDS });
    const parser = new CardStreamParser();
    expect(parser.push(json.slice(0, 40))).toEqual([]);
    const cards = parser.push(json.slice(40));
    expect(cards.map((card) => card.lemma)).toEqual(FIXTURE_CARDS.map((card) => card.lemma));
  });

  it("survives braces and the word cards inside a string", () => {
    const payload = {
      cards: [
        {
          ...FIXTURE_CARDS[0],
          example_fr: 'Elle a écrit "cards": [ok] dans la marge.',
          note: "line with } and {",
        },
      ],
    };
    const json = JSON.stringify(payload);
    const parser = new CardStreamParser();
    const found = [];
    for (let index = 0; index < json.length; index += 5) {
      found.push(...parser.push(json.slice(index, index + 5)));
    }
    expect(found).toHaveLength(1);
    expect(found[0]?.example_fr).toContain('"cards"');
  });
});
