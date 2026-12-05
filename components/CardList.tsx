import type { VocabCard } from "@/lib/schema";

const LEVEL_CLASS: Record<VocabCard["cefr_level"], string> = {
  B2: "bg-[var(--b2-bg)] text-[var(--b2)]",
  C1: "bg-[var(--c1-bg)] text-[var(--c1)]",
  C2: "bg-[var(--c2-bg)] text-[var(--c2)]",
};

export function CardList({ cards, streaming }: { cards: VocabCard[]; streaming: boolean }) {
  if (cards.length === 0 && !streaming) return null;

  return (
    <section aria-label="Study cards" className="mt-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl">Cards</h2>
        <p className="text-sm text-muted">{cards.length} ready</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2">
        {cards.map((card, index) => (
          <li
            key={`${card.lemma}-${card.expression_as_in_text}-${index}`}
            className="card-rise rounded-2xl border border-line bg-card p-4 shadow-[0_1px_0_rgba(30,26,22,0.04)]"
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tracking-wide ${LEVEL_CLASS[card.cefr_level]}`}
              >
                {card.cefr_level}
              </span>
              <span className="text-xs uppercase tracking-wide text-muted">{card.part_of_speech}</span>
            </div>
            <h3 className="mt-3 font-serif text-xl leading-tight">{card.lemma}</h3>
            {card.expression_as_in_text.toLowerCase() !== card.lemma.toLowerCase() ? (
              <p className="mt-1 text-sm text-muted">in the text: {card.expression_as_in_text}</p>
            ) : null}
            <p className="mt-3 text-base leading-relaxed" lang="zh-Hans">
              {card.meaning_zh}
            </p>
            <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed" lang="fr">
              {card.example_fr}
            </p>
            {card.note ? <p className="mt-2 text-sm text-muted">{card.note}</p> : null}
          </li>
        ))}
        {streaming ? (
          <li className="rounded-2xl border border-dashed border-line bg-card/70 p-4 text-sm text-muted">
            Reading the next card…
          </li>
        ) : null}
      </ol>
    </section>
  );
}
