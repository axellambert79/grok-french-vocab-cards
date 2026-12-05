import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { Studio } from "@/components/Studio";
import { readPublicConfig } from "@/lib/public-config";
import { io } from "next/cache";
import { Suspense } from "react";

export default function Page() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5 py-10 sm:px-8">
      <Header />
      <Suspense fallback={<StudioFallback />}>
        <LiveStudio />
      </Suspense>
    </div>
  );
}

async function LiveStudio() {
  await io();
  const config = readPublicConfig();
  return (
    <main>
      <Studio config={config} />
      <SiteFooter config={config} />
    </main>
  );
}

function StudioFallback() {
  return (
    <div className="rounded-3xl border border-line bg-card px-5 py-6 text-sm text-muted">
      Loading the editor…
    </div>
  );
}
