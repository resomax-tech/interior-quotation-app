"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LuArrowLeft, LuTriangleAlert } from "react-icons/lu";
import ButtonLink from "@/components/ButtonLink";
import PlanCanvas from "@/components/PlanCanvas";
import QuoteStepper from "@/components/QuoteStepper";
import UnitsOverlay, { unitNumbers } from "@/components/UnitsOverlay";
import { PACKAGES, ROOM_TYPES, formatRupees } from "@/lib/catalog";
import { placeAll, type Opening } from "@/lib/placement";
import { insetOf, quoteActions, useHydrated, useQuote } from "@/lib/quoteStore";
import { formatFeet } from "@/lib/units";

export default function PlaceStep() {
  const hydrated = useHydrated();
  const quote = useQuote();
  const [showNames, setShowNames] = useState(true);
  const [showOverhead, setShowOverhead] = useState(true);

  const placements = useMemo(
    () =>
      placeAll(
        quote.rooms.map((r) => {
          const i = insetOf(r);
          const shift = (o: Opening): Opening => {
            const horizontal = o.wall === "top" || o.wall === "bottom";
            const wallLen = (horizontal ? r.ftW : r.ftH) - 2 * i;
            return { ...o, at: Math.min(Math.max(o.at - i, 0), wallLen) };
          };
          return {
          id: r.id,
          type: r.type,
          ftW: r.ftW - 2 * i,
          ftH: r.ftH - 2 * i,
          openings: r.openings.map(shift),
          mainWall: r.mainWall,
          blockedWalls: r.blockedWalls,
          };
        }),
        quote.packageKey,
      ),
    [quote.rooms, quote.packageKey],
  );

  if (!hydrated) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12">
        <p className="text-sm font-light text-primary/60">Loading your quote…</p>
      </section>
    );
  }

  const plan = quote.plan;

  if (!plan || quote.rooms.length === 0) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
        <QuoteStepper current={3} />
        <div className="mt-10 rounded-2xl border border-primary/15 bg-white p-8 text-center shadow-xl">
          <p className="text-lg font-light text-primary">
            {plan ? "Mark at least one room first." : "Choose a floor plan first."}
          </p>
          <div className="mt-6 flex justify-center">
            <ButtonLink href={plan ? "/quote/rooms" : "/quote/plan"}>
              {plan ? "Go to rooms" : "Go to floor plan"}
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  const numbers = unitNumbers(placements, quote.rooms);
  const pkg = PACKAGES.find((p) => p.key === quote.packageKey)!;
  const unsized = quote.rooms.filter((r) => !r.sizeSet).length;

  return (
    <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
      <QuoteStepper current={3} />

      <span className="mt-10 block text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
        Step 4
      </span>
      <h1 className="mt-5 font-display text-4xl leading-[0.95] tracking-wide text-primary md:text-5xl">
        Place
        <span className="text-accent"> units.</span>
      </h1>
      <p className="mt-6 max-w-xl text-sm font-light leading-relaxed text-primary/90 md:text-base">
        Units are placed automatically for the {pkg.name} package, at true size. Switch package to see
        items appear and disappear. Moving and resizing units comes in the next step.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {PACKAGES.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => quoteActions.setPackage(p.key)}
            className={`rounded-md border px-4 py-2 text-xs uppercase tracking-[0.1em] ${
              p.key === quote.packageKey
                ? "border-primary bg-primary text-white"
                : "border-primary/25 text-primary hover:border-accent"
            }`}
          >
            {p.name} <span className="font-sans normal-case opacity-70">· {formatRupees(p.price)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-5 text-xs font-light text-primary/80">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} className="accent-[#122a45]" />
          Show unit names on the plan
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={showOverhead} onChange={(e) => setShowOverhead(e.target.checked)} className="accent-[#122a45]" />
          Show overhead cabinets and lofts
        </label>
      </div>

      {unsized > 0 && (
        <p className="mt-4 flex items-center gap-2 text-xs font-light text-accent">
          <LuTriangleAlert /> {unsized} room{unsized > 1 ? "s" : ""} still use a guessed size. Confirm the real size on the Rooms step.
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <PlanCanvas
          key={plan.src}
          plan={plan}
          renderOverlay={(ctx) => <UnitsOverlay rooms={quote.rooms} placements={placements} ctx={ctx} showNames={showNames} showOverhead={showOverhead} />}
        />

        <aside className="space-y-4">
          {quote.rooms.map((room) => {
            const p = placements.find((x) => x.roomId === room.id)!;
            const color = ROOM_TYPES.find((t) => t.key === room.type)?.color;
            return (
              <div key={room.id} className="rounded-2xl border border-primary/15 bg-white p-5 shadow-xl">
                <h2 className="flex items-center gap-2 text-sm font-medium text-primary">
                  <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: color }} />
                  <span className="min-w-0 flex-1 truncate">{room.name}</span>
                  <span className="text-xs font-light text-primary/60">
                    {formatFeet(room.ftW)} × {formatFeet(room.ftH)}
                  </span>
                </h2>

                <ul className="mt-3 space-y-1.5 text-sm font-light text-primary">
                  {p.units.map((u) => {
                    const n = numbers.get(u.id);
                    return (
                      <li key={u.id} className="flex items-baseline gap-2">
                        <span className="w-5 shrink-0 text-right text-xs font-medium text-primary/50">
                          {n ?? "·"}
                        </span>
                        <span className="min-w-0 flex-1">
                          {u.label}
                          {u.copy > 1 || (p.units.filter((x) => x.itemKey === u.itemKey).length > 1) ? ` ${u.copy}` : ""}
                          {u.kind === "over" && <span className="text-primary/50"> (overhead)</span>}
                          {u.kind === "loft" && <span className="text-primary/50"> (loft)</span>}
                          {u.kind === "panel" && <span className="text-primary/50"> (panel)</span>}
                        </span>
                        <span className="shrink-0 text-xs text-primary/60">{u.quoted}</span>
                      </li>
                    );
                  })}
                  {p.units.length === 0 && (
                    <li className="text-xs text-primary/50">Nothing to draw in this room for this package.</li>
                  )}
                </ul>

                {p.listed.length > 0 && (
                  <p className="mt-3 border-t border-primary/10 pt-3 text-xs font-light text-primary/60">
                    Also included (no drawing): {p.listed.map((i) => i.label).join(", ")}
                  </p>
                )}

                {p.warnings.length > 0 && (
                  <ul className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {p.warnings.map((w) => (
                      <li key={w} className="flex gap-2">
                        <LuTriangleAlert className="mt-0.5 shrink-0" /> {w}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-primary/15 pt-6">
        <Link
          href="/quote/rooms"
          className="flex items-center gap-2 text-sm uppercase tracking-wide text-primary hover:text-accent"
        >
          <LuArrowLeft /> Rooms
        </Link>
        <span className="rounded-md border border-primary/15 px-5 py-3 text-sm uppercase text-primary/35">
          Edit units · coming next
        </span>
      </div>
    </section>
  );
}
