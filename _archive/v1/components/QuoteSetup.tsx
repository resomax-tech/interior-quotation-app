"use client";

import { LuCircleCheck, LuRotateCcw } from "react-icons/lu";
import ButtonLink from "@/components/ButtonLink";
import ClientForm from "@/components/ClientForm";
import PackagePicker, { PriceLine } from "@/components/PackagePicker";
import QuoteStepper from "@/components/QuoteStepper";
import { PACKAGES, countIncluded } from "@/lib/catalog";
import { quoteActions, useHydrated, useQuote } from "@/lib/quoteStore";

function formatSaved(iso: string | null): string {
  if (!iso) return "Nothing saved yet";
  return "Saved on this device at " + new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export default function QuoteSetup() {
  const hydrated = useHydrated();
  const quote = useQuote();

  if (!hydrated) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12">
        <p className="text-sm font-light text-primary/60">Loading your quote…</p>
      </section>
    );
  }

  const pkg = PACKAGES.find((p) => p.key === quote.packageKey)!;

  function startOver() {
    if (window.confirm("Clear this quote and start a new one?")) {
      quoteActions.reset();
      window.location.reload();
    }
  }

  return (
    <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
      <QuoteStepper current={0} />

      <span className="mt-10 block text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
        New quote
      </span>
      <h1 className="mt-5 font-display text-4xl leading-[0.95] tracking-wide text-primary md:text-5xl">
        Client and
        <span className="text-accent"> package.</span>
      </h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-10">
          <div>
            <h2 className="mb-5 text-sm font-medium uppercase tracking-[0.15em] text-primary">
              1. Client details
            </h2>
            <div className="rounded-2xl border border-primary/15 bg-white p-6 shadow-xl">
              <ClientForm quote={quote} />
            </div>
          </div>

          <div>
            <h2 className="mb-5 text-sm font-medium uppercase tracking-[0.15em] text-primary">
              2. Choose a package
            </h2>
            <PackagePicker quote={quote} />
          </div>
        </div>

        <aside className="h-fit rounded-2xl bg-primary p-8 text-white lg:sticky lg:top-6">
          <span className="text-[10px] uppercase tracking-[0.2em] text-white/60">
            Quote summary
          </span>
          <p className="mt-4 font-display text-3xl">
            {quote.client.name.trim() || "Client name"}
          </p>
          <p className="mt-1 text-sm font-light text-white/70">
            {[quote.client.project, quote.client.flatType, quote.client.area && `${quote.client.area} sq ft`]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <div className="mt-8 border-t border-white/15 pt-6">
            <p className="text-xs uppercase tracking-[0.15em] text-white/60">
              {pkg.name} package
            </p>
            <p className="mt-2 text-4xl font-light">
              <PriceLine quote={quote} />
            </p>
            <p className="mt-1 text-xs font-light text-white/60">
              {countIncluded(pkg.key)} items included
              {quote.priceOverride !== null && " · custom price"}
            </p>
          </div>

          <p className="mt-8 flex items-center gap-2 text-xs font-light text-white/60">
            <LuCircleCheck className="text-accent" /> {formatSaved(quote.savedAt)}
          </p>

          <button
            type="button"
            onClick={startOver}
            className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-white/70 hover:text-accent"
          >
            <LuRotateCcw /> Clear and start over
          </button>
        </aside>
      </div>

      <div className="mt-12 flex justify-end border-t border-primary/15 pt-6">
        <ButtonLink href="/quote/plan">Continue to floor plan</ButtonLink>
      </div>
    </section>
  );
}
