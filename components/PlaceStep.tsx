"use client";

import { useState } from "react";
import { TIERS, itemsFor } from "@/lib/catalog";
import {
  layoutKey,
  legend,
  planQuote,
  roomsTotalChecks,
} from "@/lib/placement";
import { useQuote } from "@/lib/store";
import type { RoomResult, TierId } from "@/lib/types";
import PlanOverview from "./PlanOverview";
import { RoomTabs, Sec, StepNav, useScrollSpy } from "./RoomTabs";
import RoomEditor from "./RoomEditor";
import RoomPlan from "./RoomPlan";
import VastuCard from "./VastuCard";
import QuoteShell, { Card } from "./QuoteShell";

export default function PlaceStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

function Inner() {
  const { q, update } = useQuote();
  const [editing, setEditing] = useState<string | null>(null);
  const [sel, , go] = useScrollSpy(["", ...(q?.rooms.map((r) => r.id) ?? [])]);
  if (!q) return null;
  const results = planQuote(q);
  const sum = roomsTotalChecks(results);
  const open = results.reduce((s, r) => s + r.unplaced.length, 0);

  const hasPlan = !!q.plan && results.some((r) => r.room.box);

  return (
    <div className={hasPlan ? "grid gap-5 lg:grid-cols-2" : ""}>
      {hasPlan && (
        <aside className="order-first min-w-0 lg:order-last">
          <div className="lg:sticky lg:top-20 no-scrollbar lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <Card title="Whole plan with units">
              <PlanOverview
                plan={q.plan!}
                results={results}
                zoomable
                selectedId={sel}
                onSelect={go}
              />
            </Card>
          </div>
        </aside>
      )}
      <div
        className={
          hasPlan
            ? "min-w-0 no-scrollbar lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2"
            : ""
        }
      >
        <RoomTabs
          rooms={results.map((r) => ({
            id: r.room.id,
            name: r.room.name,
            flag: r.unplaced.length > 0,
          }))}
          active={sel}
          onTab={go}
        />

        <Sec id="">
          <Card title="Package">
            <div className="flex flex-wrap gap-2">
              {TIERS.map((t) => (
                <button
                  key={t.id}
                  aria-pressed={q.tier === t.id}
                  className={`btn ${q.tier === t.id ? "btn-primary" : "btn-ghost"}`}
                  onClick={() =>
                    update({ tier: t.id as TierId, price: t.price })
                  }
                >
                  {t.name}
                </button>
              ))}
            </div>
            <p
              className={`mt-3 text-sm font-medium ${sum.passed === sum.total ? "text-ok" : "text-no"}`}
            >
              {sum.passed === sum.total ? "✓" : "✗"} {sum.passed} of {sum.total}{" "}
              automatic checks passed
              {open > 0 && (
                <span className="text-grey">
                  {" "}
                  · {open} item(s) need layout confirmation on site
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-grey">
              Switching package re-places the units and resets the price to that
              package&apos;s price.
            </p>
          </Card>
          <VastuCard />
        </Sec>

        {results.length === 0 && <p className="text-grey">Add rooms first.</p>}

        <div className={`grid gap-5 ${hasPlan ? "" : "md:grid-cols-2"}`}>
          {results.map((r) => (
            <Sec key={r.room.id} id={r.room.id}>
              <Card
                title={r.room.name}
                right={
                  <div className="flex items-center gap-2">
                    {r.edited && (
                      <span className="rounded-full bg-[#eef3fb] px-2 py-0.5 text-xs font-medium text-brand">
                        Edited
                      </span>
                    )}
                    <span className="text-sm text-grey">
                      {r.room.w}&apos; x {r.room.l}&apos;
                    </span>
                    {editing !== r.room.id && (
                      <button
                        className="btn btn-ghost !min-h-9 !px-3 text-sm"
                        onClick={() => setEditing(r.room.id)}
                      >
                        Edit unit positions
                      </button>
                    )}
                  </div>
                }
              >
                {editing === r.room.id ? (
                  <RoomEditor
                    room={r.room}
                    tier={q.tier}
                    units={r.units}
                    unplaced={r.unplaced}
                    edited={!!r.edited}
                    onSave={(d) =>
                      update((cur) => ({
                        ...cur,
                        manual: {
                          ...cur.manual,
                          [r.room.id]: {
                            key: layoutKey(r.room, cur.tier, cur.vastu),
                            units: d.units,
                            unplaced: d.unplaced,
                          },
                        },
                      }))
                    }
                    onReset={() =>
                      update((cur) => {
                        const m = { ...cur.manual };
                        delete m[r.room.id];
                        return { ...cur, manual: m };
                      })
                    }
                    onDone={() => setEditing(null)}
                  />
                ) : (
                  <>
                    <RoomPlan room={r.room} units={r.units} />
                    <PackageChecklist r={r} tier={q.tier} />
                    <ol className="mt-3 space-y-1 text-sm">
                      {legend(r).map((l) => (
                        <li key={l.n} className="flex gap-2">
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                            {l.n}
                          </span>
                          <span>
                            {l.name} <span className="text-grey">{l.size}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                    {r.unplaced.length > 0 && (
                      <div className="mt-3 rounded-lg bg-[#fff4e5] p-3 text-sm">
                        <b>
                          Included in package, layout to be confirmed on site
                        </b>
                        <ul className="mt-1 list-disc pl-5">
                          {r.unplaced.map((u, i) => (
                            <li key={i}>
                              {u.name} {u.size}:{" "}
                              <span className="text-grey">{u.reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <ul className="mt-3 space-y-0.5 text-xs">
                      {r.checks.map((c) => (
                        <li
                          key={c.label}
                          className={c.ok ? "text-ok" : "text-no"}
                        >
                          {c.ok ? "✓" : "✗"} {c.label}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            </Sec>
          ))}
        </div>

        <StepNav
          backHref="/quote/rooms"
          backLabel="← Rooms"
          nextHref="/quote/print"
          nextLabel="Next: Quotation →"
        />
      </div>
    </div>
  );
}

/** Every unit the package gives this room, and whether it has a place in the layout. */
function PackageChecklist({ r, tier }: { r: RoomResult; tier: TierId }) {
  const rows = itemsFor(r.room.type, tier).map((i) => {
    const state = r.units.some((u) => u.itemId === i.id)
      ? "placed"
      : r.unplaced.some((u) => u.itemId === i.id)
        ? "missing"
        : "listed";
    return { id: i.id, name: i.name, state };
  });
  const extras = r.units.filter(
    (u) => u.extra && !rows.some((x) => x.id === u.itemId),
  );
  const drawn = rows.filter((x) => x.state !== "listed");
  const placed = drawn.filter((x) => x.state === "placed").length;
  const missing = drawn.length - placed;
  return (
    <div className="mt-3 rounded-xl border border-[#e6e0d8] bg-[#faf8f5] p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <b className="text-navy">Package units for this room</b>
        <span className={missing === 0 ? "text-ok" : "text-[#b45309]"}>
          {missing === 0 ? "✓ " : "! "}
          {placed} of {drawn.length} placed
        </span>
      </div>
      <ul className="mt-2 grid gap-x-4 gap-y-0.5 text-xs sm:grid-cols-2">
        {rows.map((x) => (
          <li
            key={x.id}
            className={
              x.state === "placed"
                ? "text-ok"
                : x.state === "missing"
                  ? "text-[#b45309]"
                  : "text-grey"
            }
          >
            {x.state === "placed" ? "✓" : x.state === "missing" ? "!" : "·"}{" "}
            {x.name}
            <span className="text-grey">
              {x.state === "placed"
                ? ""
                : x.state === "missing"
                  ? ": not placed"
                  : ": included, no drawing"}
            </span>
          </li>
        ))}
        {extras.map((u, i) => (
          <li key={"e" + i} className="text-brand">
            + {u.name}{" "}
            <span className="text-grey">: extra, not in the package</span>
          </li>
        ))}
      </ul>
      {missing > 0 && (
        <p className="mt-2 text-xs text-grey">
          Use Edit unit positions, then Place in room, to put a missing unit in.
        </p>
      )}
    </div>
  );
}
