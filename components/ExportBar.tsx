"use client";

import { cardsToCopyTable, cardsToCsv, cardsToTsv } from "@/lib/export";
import type { VocabCard } from "@/lib/schema";
import { useState } from "react";

export function ExportBar({ cards }: { cards: VocabCard[] }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  if (cards.length === 0) return null;

  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <button type="button" className="button-secondary" onClick={() => download("french-vocab-cards.tsv", cardsToTsv(cards), "text/tab-separated-values")}>
        Download TSV
      </button>
      <button type="button" className="button-secondary" onClick={() => download("french-vocab-cards.csv", cardsToCsv(cards), "text/csv")}>
        Download CSV
      </button>
      <button
        type="button"
        className="button-secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(cardsToCopyTable(cards));
            setCopyState("copied");
          } catch {
            setCopyState("failed");
          }
          window.setTimeout(() => setCopyState("idle"), 2000);
        }}
      >
        {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy table"}
      </button>
    </div>
  );
}

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
