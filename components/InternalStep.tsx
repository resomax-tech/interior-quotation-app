"use client";

import Link from "next/link";
import { ITEMS, tierById } from "@/lib/catalog";
import {
  COMPASS_NAME,
  compassOf,
  planQuote,
  vastuSummary,
} from "@/lib/placement";
import { computeTotals, inr } from "@/lib/pricing";
import { useQuote } from "@/lib/store";
import QuoteShell, { Card } from "./QuoteShell";

export default function InternalStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

function Inner() {
  const { q } = useQuote();
  if (!q) return null;
  const results = planQuote(q);
  const t = computeTotals(q);
  const tier = tierById(q.tier);
  const failed = results.flatMap((r) =>
    r.checks.filter((c) => !c.ok).map((c) => `${r.room.name}: ${c.label}`),
  );
  const open = results.flatMap((r) =>
    r.unplaced.map((u) => `${r.room.name}: ${u.name} ${u.size} (${u.reason})`),
  );
  const extraUnits = results.flatMap((r) =>
    r.units
      .filter((u) => u.extra && u.size !== "L-run")
      .map((u) => `${r.room.name}: ${u.name} ${u.size}`),
  );
  const catalogueNotes = Array.from(
    new Set(
      ITEMS.filter((i) => i.note && i.tiers[q.tier]).map(
        (i) => i.note as string,
      ),
    ),
  );

  const ready: { ok: boolean; label: string }[] = [
    { ok: q.client.name.trim() !== "", label: "Client name entered" },
    {
      ok: q.client.phone.replace(/\D/g, "").length >= 10,
      label: "Client phone entered (10+ digits)",
    },
    { ok: q.rooms.length > 0, label: "At least one room added" },
    {
      ok: q.rooms.every((r) => !r.flag),
      label: "Every AI-read room has been checked by a person",
    },
    { ok: failed.length === 0, label: "All automatic checks passed" },
    { ok: open.length === 0, label: "Every item has a place in the layout" },
    {
      ok: extraUnits.length === 0 || q.extras.length > 0,
      label: "Extra units (not in the package) are charged under Extras",
    },
    { ok: q.price > 0, label: "Package price set" },
    {
      ok: q.price === tier.price,
      label: `Price equals the ${tier.name} package price (${inr(tier.price)}). Edited prices are fine, just confirm.`,
    },
  ];

  return (
    <>
      <p className="no-print mb-4 text-sm text-grey">
        Internal sheet. This is not part of the client quotation.
      </p>

      <Card title="Ready to send?">
        <ul className="space-y-1 text-sm">
          {ready.map((r) => (
            <li key={r.label} className={r.ok ? "text-ok" : "text-[#b45309]"}>
              {r.ok ? "✓" : "!"} {r.label}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Total {inr(t.total)} · {tier.name} · {q.rooms.length} room(s)
        </p>
      </Card>

      {open.length > 0 && (
        <Card title="Items needing layout confirmation on site">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {open.map((o, i) => (
              <li key={`${i}-${o}`}>{o}</li>
            ))}
          </ul>
        </Card>
      )}

      {failed.length > 0 && (
        <Card title="Failed checks">
          <ul className="list-disc space-y-1 pl-5 text-sm text-no">
            {failed.map((o, i) => (
              <li key={`${i}-${o}`}>{o}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Assumptions behind the layout">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            Sizes in the package PDF are width x height (wall view). Floor depth
            is assumed per item, listed per room below.
          </li>
          <li>
            Room sizes are the printed clear dimensions typed in by the team,
            not measured from the picture.
          </li>
          <li>
            Pricing is a flat package price plus extras, minus discount, plus
            GST. No per-room price.
          </li>
          {catalogueNotes.map((n, i) => (
            <li key={`${i}-${n}`} className="text-[#b45309]">
              {n}
            </li>
          ))}
        </ul>
        {results.map((r) => (
          <div key={r.room.id} className="mt-4">
            <h3 className="font-semibold text-navy">{r.room.name}</h3>
            {r.notes.length === 0 ? (
              <p className="text-sm text-grey">No estimated values.</p>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {r.notes.map((n, i) => (
                  <li key={`${i}-${n}`}>{n}</li>
                ))}
              </ul>
            )}
            <ul className="mt-1 space-y-0.5 text-xs">
              {r.checks.map((c) => (
                <li key={c.label} className={c.ok ? "text-ok" : "text-no"}>
                  {c.ok ? "✓" : "✗"} {c.label}
                  {c.detail ? ` (${c.detail})` : ""}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Card>

      <Card title="How the units are placed (the logic)">
        <p className="mb-3 text-sm text-grey">
          Every room is placed by the same steps, so the same room and package
          always give the same layout. A hand edit in the Place step replaces
          the automatic layout for that room.
        </p>

        <h3 className="font-semibold text-navy">1. Rules a layout must keep</h3>
        <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
          <li>Every unit is inside the room, and no two units overlap.</li>
          <li>
            The 3&apos; x 3&apos; square in front of every door (the main door
            and any other door) stays empty. A room marked &quot;No door&quot;
            has no main door square.
          </li>
          <li>A 3&apos; walkway is kept wherever two units face each other.</li>
          <li>Tall units are never placed in front of a window.</li>
          <li>
            Nothing is placed against a side that is open to the next space,
            except the breakfast counter, which belongs there.
          </li>
          <li>
            All free floor can be walked to from a door, and every unit has at
            least one side you can walk to (bedside tables are reached from the
            bed).
          </li>
          <li>
            Sizes are never shrunk. An item that does not fit is listed for
            confirmation on site, with the reason, and is not forced in.
          </li>
        </ul>

        <h3 className="font-semibold text-navy">
          2. How each kind of unit is placed
        </h3>
        <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
          <li>
            Items are placed in order of importance (bed, counters, tall units,
            wall units), wider ones first. The program tries several layouts at
            each step and keeps the best-scoring one.
          </li>
          <li>
            Wall units sit against a wall in half-foot steps. Wall length is
            preferred, and gaps under 1.5&apos; beside a unit are marked down
            because they are unusable.
          </li>
          <li>
            Bed: centred on a wall with a bedside table each side when the wall
            is long enough. It prefers the wall opposite the door and a wall
            without a window, and avoids the door wall.
          </li>
          <li>
            Kitchen counter: a straight run, or an L-shape in any corner with
            every split of the run. A window above it scores well; running along
            the door wall scores down.
          </li>
          <li>
            Window seating goes under a window, centred on it (at least 2&apos;
            of it overlapping, length capped at 7&apos;). With no window it
            takes a plain wall.
          </li>
          <li>
            TV: centred on a wall, off the windows, on the wall opposite the
            door when possible.
          </li>
          <li>Breakfast counter: along the open side of the kitchen.</li>
          <li>
            Panelling, overhead cabinets, loft and headboard are not floor
            units. They sit on the unit they belong to and follow it around an
            L.
          </li>
        </ul>

        <h3 className="font-semibold text-navy">
          3. Vastu{" "}
          {q.vastu?.on ? "(ON for this quotation)" : "(OFF for this quotation)"}
        </h3>
        {q.vastu?.on ? (
          <p className="mb-2 text-sm">
            North is the{" "}
            {{ N: "top", E: "right", S: "bottom", W: "left" }[q.vastu.north]}{" "}
            side of the plan, so the top wall faces{" "}
            {COMPASS_NAME[compassOf(q.vastu.north, "N")]}, the right wall{" "}
            {COMPASS_NAME[compassOf(q.vastu.north, "E")]}, the bottom wall{" "}
            {COMPASS_NAME[compassOf(q.vastu.north, "S")]} and the left wall{" "}
            {COMPASS_NAME[compassOf(q.vastu.north, "W")]}.
          </p>
        ) : (
          <p className="mb-2 text-sm text-grey">
            Turn it on in the Plan or Place step. When off, none of the rules
            below are used.
          </p>
        )}
        <p className="mb-2 text-sm text-grey">
          Vastu only adds a preference to the placement score. It picks the
          better wall when one fits and never stops a unit from fitting. If
          following it would leave a unit out, that room is placed without it
          and its notes say so. It works on the wall a unit stands against, not
          on where the room sits in the whole house.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead className="text-xs uppercase text-grey">
              <tr>
                <th className="py-1 pr-3">Unit</th>
                <th className="py-1 pr-3">Best wall</th>
                <th className="py-1 pr-3">Avoid</th>
                <th className="py-1">Reason</th>
              </tr>
            </thead>
            <tbody>
              {vastuSummary().map((v) => (
                <tr key={v.label} className="border-t border-[#eee] align-top">
                  <td className="py-1 pr-3 font-medium text-navy">{v.label}</td>
                  <td className="py-1 pr-3">{v.best}</td>
                  <td className="py-1 pr-3">{v.avoid}</td>
                  <td className="py-1 text-grey">{v.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex justify-between">
        <Link href="/quote/print" className="btn btn-ghost">
          ← Quotation
        </Link>
      </div>
    </>
  );
}
