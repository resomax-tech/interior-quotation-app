"use client";

import { useQuote } from "@/lib/store";
import type { Wall } from "@/lib/types";
import { Card } from "./QuoteShell";

const SIDES: { id: Wall; label: string }[] = [
  { id: "N", label: "Top of the plan" },
  { id: "E", label: "Right side of the plan" },
  { id: "S", label: "Bottom of the plan" },
  { id: "W", label: "Left side of the plan" },
];

/** Turns Vastu on or off for unit placement, and sets which side of the plan faces North. */
export default function VastuCard() {
  const { q, update } = useQuote();
  if (!q) return null;
  const v = q.vastu ?? { on: false, north: "N" as Wall };
  const set = (p: Partial<typeof v>) => update({ vastu: { ...v, ...p } });
  return (
    <Card title="Vastu">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5"
          checked={v.on}
          onChange={(e) => set({ on: e.target.checked })}
        />
        <span>
          <span className="font-medium text-navy">
            Follow Vastu when placing units
          </span>
          <span className="block text-grey">
            Units go to the wall that suits them best when it fits: bed head to
            the south or west, kitchen counter to the east or south, pooja unit
            to the north or east, heavy storage to the south and west. A unit is
            never left out for Vastu, and a room that cannot follow it says so
            in its notes.
          </span>
        </span>
      </label>
      <div className={`mt-3 ${v.on ? "" : "opacity-60"}`}>
        <label
          className="mb-1 block text-sm font-medium text-navy"
          htmlFor="north"
        >
          Which side of the plan faces North?
        </label>
        <select
          id="north"
          className="field !w-auto"
          value={v.north}
          onChange={(e) => set({ north: e.target.value as Wall })}
        >
          {SIDES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-grey">
          Look for the north arrow on the plan. Reading the plan with AI fills
          this in when it finds one. Changing it makes hand-edited layouts start
          again from the automatic one.
        </p>
      </div>
    </Card>
  );
}
