import { formatBytes, formatWindow } from "@/lib/format";
import type { PublicConfig } from "@/lib/public-config";

export function SiteFooter({ config }: { config: PublicConfig }) {
  return (
    <footer className="mt-12 border-t border-line pt-5 text-sm leading-relaxed text-muted">
      <p>
        {config.maxInputChars.toLocaleString("en-US")} character cap · {config.rateLimitCapacity}{" "}
        requests / {formatWindow(config.rateLimitWindowMs)} per IP · audio up to{" "}
        {formatBytes(config.maxAudioBytes)} · text model {config.model} · speech model{" "}
        {config.sttModel}
      </p>
      <p className="mt-2">
        The rate limit is an in-memory token bucket on each server process. A bring-your-own key is
        used for that request only and is not stored. MIT license.
      </p>
      <p className="mt-2">
        <a
          className="underline decoration-line underline-offset-4 hover:text-ink"
          href="https://docs.x.ai/developers/models"
        >
          Grok model docs
        </a>
      </p>
    </footer>
  );
}
