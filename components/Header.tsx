export function Header() {
  return (
    <header className="mb-8">
      <a href="#transcript" className="sr-only focus:not-sr-only">
        Skip to the transcript
      </a>
      <div className="flex items-start gap-4">
        <div
          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink font-serif text-lg text-paper"
          aria-hidden="true"
        >
          Fr
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal">
            French · B2 to C2
          </p>
          <h1 className="mt-1 font-serif text-4xl leading-none tracking-tight">French Vocab Cards</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">
            Paste a French transcript. Grok extracts B2–C2 words and expressions as study cards
            with Simplified Chinese meanings.
          </p>
        </div>
      </div>
    </header>
  );
}
