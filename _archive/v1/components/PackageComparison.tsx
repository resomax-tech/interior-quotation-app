import { Fragment } from "react";
import { LuCheck, LuX, LuTriangleAlert } from "react-icons/lu";
import {
  CATALOG,
  PACKAGES,
  ROOM_TYPES,
  TIER_KEYS,
  countIncluded,
  formatRupees,
  formatSize,
  isIncluded,
  type TierKey,
  type TierValue,
} from "@/lib/catalog";

const tierColor: Record<TierKey, string> = {
  gold: "bg-tier-gold",
  diamond: "bg-tier-diamond",
  platinum: "bg-tier-platinum",
};

function Cell({ value, flagged }: { value: TierValue; flagged: boolean }) {
  if (!isIncluded(value)) {
    return (
      <span className="flex justify-center text-primary/30" aria-label="Not included">
        <LuX size={18} />
      </span>
    );
  }

  const size = formatSize(value);

  return (
    <span className="flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-2">
      <LuCheck size={18} className="text-emerald-600" aria-label="Included" />
      {size && (
        <span
          className={`text-xs font-light sm:text-sm ${flagged ? "text-accent" : "text-primary/80"}`}
        >
          {size}
        </span>
      )}
    </span>
  );
}

export default function PackageComparison() {
  const flagged = CATALOG.filter((item) => item.note);

  return (
    <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
      <span className="text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
        Packages
      </span>
      <h1 className="mt-5 font-display text-4xl leading-[0.95] tracking-wide text-primary md:text-6xl">
        Choose the perfect
        <span className="text-accent"> interior package.</span>
      </h1>
      <p className="mt-6 max-w-xl text-sm font-light leading-relaxed text-primary/90 md:text-base">
        Everything each package includes, with sizes as printed in the Itivas
        package sheet. All prices are for a 3 BHK.
      </p>

      {flagged.length > 0 && (
        <div className="mt-8 rounded-2xl border border-accent/40 bg-copperfield-50 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <LuTriangleAlert className="text-accent" />
            {flagged.length} items need confirmation from Itivas
          </p>
          <ul className="mt-3 space-y-2 text-sm font-light text-primary/80">
            {flagged.map((item) => (
              <li key={item.room + item.key}>
                <span className="font-medium text-primary">{item.label}:</span>{" "}
                {item.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-10 overflow-hidden rounded-2xl border border-primary/15 bg-white shadow-xl">
        {/* Package header */}
        <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-2 border-b border-primary/15 bg-copperfield-50 px-3 py-5 sm:px-6">
          <div />
          {PACKAGES.map((p) => (
            <div key={p.key} className="text-center">
              <span
                className={`inline-block rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white ${tierColor[p.key]}`}
              >
                {p.name}
              </span>
              <p className="mt-3 text-xl font-light text-primary sm:text-3xl">
                {formatRupees(p.price)}
              </p>
              <p className="text-[10px] uppercase tracking-[0.15em] text-primary/60">
                For 3 BHK
              </p>
              <p className="mx-auto mt-2 hidden max-w-[15rem] text-xs font-light leading-relaxed text-primary/65 lg:block">
                {p.tagline}
              </p>
            </div>
          ))}
        </div>

        {/* Sections */}
        {ROOM_TYPES.map((room) => {
          const items = CATALOG.filter((item) => item.room === room.key);

          return (
            <Fragment key={room.key}>
              <div className="border-b border-primary/10 bg-white px-3 pb-2 pt-6 sm:px-6">
                <h2 className="text-sm font-medium uppercase tracking-[0.15em] text-primary">
                  {room.section}
                </h2>
              </div>
              {items.map((item, i) => (
                <div
                  key={item.room + item.key}
                  className={`grid grid-cols-[1.3fr_1fr_1fr_1fr] items-center gap-2 px-3 py-3 sm:px-6 ${
                    i % 2 === 0 ? "bg-copperfield-50/60" : "bg-white"
                  }`}
                >
                  <div className="text-sm font-light text-primary sm:text-base">
                    {item.label}
                    {item.note && (
                      <LuTriangleAlert
                        className="ml-2 inline text-accent"
                        size={14}
                        aria-label="Needs confirmation"
                      />
                    )}
                  </div>
                  {TIER_KEYS.map((tier) => (
                    <Cell
                      key={tier}
                      value={item.tiers[tier]}
                      flagged={Boolean(item.note)}
                    />
                  ))}
                </div>
              ))}
            </Fragment>
          );
        })}

        {/* Totals for checking */}
        <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-2 border-t border-primary/15 bg-primary px-3 py-4 text-white sm:px-6">
          <div className="text-xs uppercase tracking-[0.15em] text-white/70">
            Items included
          </div>
          {TIER_KEYS.map((tier) => (
            <div key={tier} className="text-center text-lg font-light">
              {countIncluded(tier)}
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs font-light text-primary/60">
        Sizes are quoted width × height. Orange text marks values to confirm.
      </p>
    </section>
  );
}
