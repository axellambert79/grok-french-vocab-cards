import { frenchColumn } from "@/lib/export";
import type { VocabCard } from "@/lib/schema";

export function StudyTable({ cards }: { cards: VocabCard[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby="table-heading">
      <h2 id="table-heading" className="font-serif text-2xl">
        French / Chinese
      </h2>
      <p className="mt-1 text-sm text-muted">Select the table, or copy it as two columns.</p>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <thead className="bg-paper/80 text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                French
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Chinese meaning + example
              </th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card, index) => (
              <tr key={`${card.lemma}-row-${index}`} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3 font-serif text-base font-medium text-ink" lang="fr">
                  {frenchColumn(card)}
                </th>
                <td className="px-4 py-3">
                  <p lang="zh-Hans">{card.meaning_zh}</p>
                  <p className="mt-1 text-muted" lang="fr">
                    {card.example_fr}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
