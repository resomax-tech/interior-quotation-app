"use client";

import { useState } from "react";
import { LuCheck } from "react-icons/lu";
import Field, { inputClass } from "@/components/Field";
import { PACKAGES, countIncluded, formatRupees, type TierKey } from "@/lib/catalog";
import { effectivePrice, quoteActions, type QuoteState } from "@/lib/quoteStore";

const tierColor: Record<TierKey, string> = {
  gold: "bg-tier-gold",
  diamond: "bg-tier-diamond",
  platinum: "bg-tier-platinum",
};

export default function PackagePicker({ quote }: { quote: QuoteState }) {
  const selected = PACKAGES.find((p) => p.key === quote.packageKey)!;
  const [text, setText] = useState(
    quote.priceOverride !== null ? String(quote.priceOverride) : "",
  );
  const parsed = text.trim() === "" ? null : Number(text);
  const invalid = parsed !== null && (!Number.isFinite(parsed) || parsed <= 0);
  const isNon3Bhk = quote.client.flatType !== "3 BHK";

  function onPrice(value: string) {
    setText(value);
    const n = value.trim() === "" ? null : Number(value);
    if (n === null) quoteActions.setPriceOverride(null);
    else if (Number.isFinite(n) && n > 0) quoteActions.setPriceOverride(n);
  }

  function choose(key: TierKey) {
    setText("");
    quoteActions.setPackage(key);
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Package" className="grid gap-3 sm:grid-cols-3">
        {PACKAGES.map((p) => {
          const active = p.key === quote.packageKey;
          return (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(p.key)}
              className={`relative rounded-2xl border-2 bg-white p-4 text-left transition-colors ${
                active ? "border-primary shadow-lg" : "border-primary/15 hover:border-accent"
              }`}
            >
              {active && (
                <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">
                  <LuCheck size={14} />
                </span>
              )}
              <span
                className={`inline-block rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white ${tierColor[p.key]}`}
              >
                {p.name}
              </span>
              <p className="mt-3 text-2xl font-light text-primary">{formatRupees(p.price)}</p>
              <p className="text-[10px] uppercase tracking-[0.15em] text-primary/60">
                For 3 BHK · {countIncluded(p.key)} items
              </p>
              <p className="mt-2 text-xs font-light leading-relaxed text-primary/65">
                {p.tagline}
              </p>
            </button>
          );
        })}
      </div>

      <div className="mt-6 max-w-sm">
        <Field
          label="Custom price (₹ Lakhs) — optional"
          error={invalid ? "Enter a number greater than 0." : undefined}
        >
          <input
            value={text}
            onChange={(e) => onPrice(e.target.value)}
            className={inputClass}
            inputMode="decimal"
            placeholder={`Standard: ${selected.price}`}
          />
        </Field>
        <p className="mt-2 text-xs font-light text-primary/60">
          Leave empty to use the standard {selected.name} price. Prices are for a 3 BHK.
          {isNon3Bhk && (
            <span className="text-accent">
              {" "}
              This is a {quote.client.flatType}: adjust the price if it should differ.
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

export function PriceLine({ quote }: { quote: QuoteState }) {
  return <>{formatRupees(effectivePrice(quote))}</>;
}
