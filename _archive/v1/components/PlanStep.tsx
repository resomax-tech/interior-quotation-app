"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuArrowLeft, LuImagePlus, LuTrash2, LuTriangleAlert } from "react-icons/lu";
import ButtonLink from "@/components/ButtonLink";
import PlanCanvas from "@/components/PlanCanvas";
import QuoteStepper from "@/components/QuoteStepper";
import { fileToPlan } from "@/lib/imageUtils";
import { quoteActions, useHydrated, useQuote, type PlanImage } from "@/lib/quoteStore";
import { SAMPLE_PLANS } from "@/lib/samples";

export default function PlanStep() {
  const hydrated = useHydrated();
  const quote = useQuote();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  /** Rooms are marked on one specific plan, so changing the plan clears them. */
  function choosePlan(next: PlanImage | null) {
    if (next && next.src === quote.plan?.src) return;
    if (
      quote.rooms.length > 0 &&
      !window.confirm("Changing the plan will remove the rooms you marked on it. Continue?")
    ) {
      return;
    }
    quoteActions.setPlan(next);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      choosePlan(await fileToPlan(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "That image could not be loaded.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  if (!hydrated) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12">
        <p className="text-sm font-light text-primary/60">Loading your quote…</p>
      </section>
    );
  }

  const plan = quote.plan;

  return (
    <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
      <QuoteStepper current={1} />

      <span className="mt-10 block text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
        Step 2
      </span>
      <h1 className="mt-5 font-display text-4xl leading-[0.95] tracking-wide text-primary md:text-5xl">
        Floor
        <span className="text-accent"> plan.</span>
      </h1>
      <p className="mt-6 max-w-xl text-sm font-light leading-relaxed text-primary/90 md:text-base">
        Upload the client&apos;s 2D plan, or try one of the sample plans. In the next
        step you will mark each room on it.
      </p>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {error && (
        <p className="mt-6 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <LuTriangleAlert /> {error}
        </p>
      )}

      {!plan ? (
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging ? "border-accent bg-copperfield-50" : "border-primary/25 bg-white hover:border-accent"
            }`}
          >
            <LuImagePlus size={32} className="text-accent" />
            <span className="text-lg font-light text-primary">
              {busy ? "Preparing your plan…" : "Upload a floor plan"}
            </span>
            <span className="text-xs font-light text-primary/60">
              Click to choose, or drag an image here · JPG, PNG or WEBP
            </span>
          </button>

          <div>
            <h2 className="mb-4 text-sm font-medium uppercase tracking-[0.15em] text-primary">
              Or try a sample plan
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
              {SAMPLE_PLANS.map((p) => (
                <button
                  key={p.src}
                  type="button"
                  onClick={() => choosePlan(p)}
                  className="group overflow-hidden rounded-xl border border-primary/15 bg-white text-left transition-colors hover:border-accent"
                >
                  <Image
                    src={p.src}
                    alt={p.name}
                    width={p.width}
                    height={p.height}
                    className="h-28 w-full bg-white object-contain p-1"
                  />
                  <span className="block border-t border-primary/10 px-3 py-2 text-xs font-light text-primary/80">
                    {p.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-light text-primary/80">
              <span className="font-medium text-primary">{plan.name}</span>
              <span className="text-primary/50">
                {" "}
                · {plan.width} × {plan.height} px
              </span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex items-center gap-2 rounded-md border border-primary/25 px-3 py-2 text-xs uppercase tracking-[0.1em] text-primary hover:border-accent hover:text-accent"
              >
                <LuImagePlus /> {busy ? "Preparing…" : "Replace plan"}
              </button>
              <button
                type="button"
                onClick={() => choosePlan(null)}
                className="flex items-center gap-2 rounded-md border border-primary/25 px-3 py-2 text-xs uppercase tracking-[0.1em] text-primary hover:border-red-500 hover:text-red-600"
              >
                <LuTrash2 /> Remove
              </button>
            </div>
          </div>

          <PlanCanvas key={plan.src} plan={plan} />

          <div className="mt-6">
            <h2 className="mb-3 text-xs uppercase tracking-[0.15em] text-primary/60">
              Switch to a sample
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {SAMPLE_PLANS.map((p) => (
                <button
                  key={p.src}
                  type="button"
                  onClick={() => choosePlan(p)}
                  aria-label={p.name}
                  title={p.name}
                  className={`shrink-0 overflow-hidden rounded-lg border-2 bg-white ${
                    plan.src === p.src ? "border-primary" : "border-primary/15 hover:border-accent"
                  }`}
                >
                  <Image
                    src={p.src}
                    alt={p.name}
                    width={p.width}
                    height={p.height}
                    className="h-16 w-20 object-contain p-0.5"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-primary/15 pt-6">
        <Link
          href="/quote"
          className="flex items-center gap-2 text-sm uppercase tracking-wide text-primary hover:text-accent"
        >
          <LuArrowLeft /> Client and package
        </Link>
        {plan ? (
          <ButtonLink href="/quote/rooms">Mark the rooms</ButtonLink>
        ) : (
          <span className="rounded-md border border-primary/15 px-5 py-3 text-sm uppercase text-primary/35">
            Choose a plan to continue
          </span>
        )}
      </div>
    </section>
  );
}
