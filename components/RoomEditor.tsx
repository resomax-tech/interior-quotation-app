"use client";

import { useRef, useState } from "react";
import { ITEMS, fmtSize, itemsFor } from "@/lib/catalog";
import { badUnits, findSpot, geometryChecks, stripFor } from "@/lib/placement";
import type {
  PlacedUnit,
  Rect,
  Room,
  TierId,
  Unplaced,
  Wall,
} from "@/lib/types";
import RoomPlan from "./RoomPlan";

interface Draft {
  units: PlacedUnit[];
  unplaced: Unplaced[];
}

const snap = (v: number) => Math.round(v * 2) / 2;

function clampTo(room: Room, u: Rect, x: number, y: number) {
  let nx = Math.min(Math.max(x, 0), room.w - u.w);
  let ny = Math.min(Math.max(y, 0), room.l - u.h);
  // stick to a wall when within half a foot of it
  if (nx < 0.5) nx = 0;
  if (room.w - (nx + u.w) < 0.5) nx = room.w - u.w;
  if (ny < 0.5) ny = 0;
  if (room.l - (ny + u.h) < 0.5) ny = room.l - u.h;
  return { x: nx, y: ny };
}

export default function RoomEditor({
  room,
  tier,
  units,
  unplaced,
  onSave,
  onReset,
  onDone,
  edited,
}: {
  room: Room;
  tier: TierId;
  units: PlacedUnit[];
  unplaced: Unplaced[];
  onSave: (d: Draft) => void;
  onReset: () => void;
  onDone: () => void;
  edited: boolean;
}) {
  const [draft, setDraft] = useState<Draft>({ units, unplaced });
  const [addId, setAddId] = useState("");
  const [sel, setSel] = useState<number | undefined>();
  const [msg, setMsg] = useState("");
  const draftRef = useRef(draft);
  const svgRef = useRef<SVGSVGElement>(null);

  const apply = (d: Draft, save = true) => {
    draftRef.current = d;
    setDraft(d);
    if (save) onSave(d);
  };

  const moveUnit = (d: Draft, i: number, x: number, y: number): Draft => {
    const u = d.units[i];
    const p = clampTo(room, u, x, y);
    const dx = p.x - u.x;
    const dy = p.y - u.y;
    const moved = { ...u, ...p, wall: undefined };
    return {
      ...d,
      units: d.units.map((v, j) =>
        j === i
          ? moved
          : v.kind === "overlay" && v.anchor === u.itemId
            ? singleFloor(d, u)
              ? reattach(v, moved)
              : { ...v, x: v.x + dx, y: v.y + dy }
            : v,
      ),
    };
  };

  /** True when this item is one block on the floor (not an L-shaped run), so panelling can be re-fitted to it. */
  const singleFloor = (d: Draft, u: PlacedUnit) =>
    u.kind === "floor" &&
    d.units.filter((v) => v.kind === "floor" && v.itemId === u.itemId)
      .length === 1;

  /** Put panelling, cabinets or a headboard back on the wall nearest to its unit, keeping its own length and thickness. */
  const reattach = (v: PlacedUnit, unit: Rect): PlacedUnit => ({
    ...v,
    ...stripFor(room, unit, Math.max(v.w, v.h), Math.min(v.w, v.h)),
  });

  const onDown = (i: number, e: React.PointerEvent) => {
    e.preventDefault();
    setSel(i);
    setMsg("");
    const svg = svgRef.current;
    if (!svg) return;
    const toFeet = (cx: number, cy: number) => {
      const r = svg.getBoundingClientRect();
      return {
        fx: ((cx - r.left) / r.width) * (room.w + 4) - 2,
        fy: ((cy - r.top) / r.height) * (room.l + 4) - 2,
      };
    };
    const start = toFeet(e.clientX, e.clientY);
    const u0 = draftRef.current.units[i];
    let moved = false;
    const move = (ev: PointerEvent) => {
      const p = toFeet(ev.clientX, ev.clientY);
      const nx = snap(u0.x + (p.fx - start.fx));
      const ny = snap(u0.y + (p.fy - start.fy));
      moved = true;
      apply(moveUnit(draftRef.current, i, nx, ny), false);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (moved) onSave(draftRef.current);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const nudge = (dx: number, dy: number) => {
    if (sel === undefined) return;
    const u = draft.units[sel];
    apply(moveUnit(draft, sel, u.x + dx, u.y + dy));
  };

  const rotate = () => {
    if (sel === undefined) return;
    const u = draft.units[sel];
    const hasOverlay = draft.units.some(
      (v) => v.kind === "overlay" && v.anchor === u.itemId,
    );
    if (hasOverlay && !singleFloor(draft, u)) {
      setMsg(
        "This L-shaped unit has panelling or cabinets on it. Remove it and place it again to turn it.",
      );
      return;
    }
    const cx = u.x + u.w / 2;
    const cy = u.y + u.h / 2;
    const r = { ...u, w: u.h, h: u.w };
    const p = clampTo(room, r, snap(cx - r.w / 2), snap(cy - r.h / 2));
    // after turning, slide the unit back against the nearest real wall (an open side is not a wall)
    const dist: Record<string, number> = {
      N: p.y,
      S: room.l - (p.y + r.h),
      W: p.x,
      E: room.w - (p.x + r.w),
    };
    // an upright unit lies along the left or right wall, a flat one along the top or bottom wall
    const along: Wall[] =
      r.h > r.w ? ["W", "E"] : r.w > r.h ? ["N", "S"] : ["N", "S", "W", "E"];
    const real = along
      .filter((w) => !(room.open ?? []).includes(w))
      .sort((a, b) => dist[a] - dist[b])[0];
    const snapped =
      real === "N"
        ? { x: p.x, y: 0 }
        : real === "S"
          ? { x: p.x, y: room.l - r.h }
          : real === "W"
            ? { x: 0, y: p.y }
            : real === "E"
              ? { x: room.w - r.w, y: p.y }
              : p;
    const turned = { ...r, ...snapped, wall: undefined };
    apply({
      ...draft,
      units: draft.units.map((v, j) =>
        j === sel
          ? turned
          : v.kind === "overlay" && v.anchor === u.itemId
            ? reattach(v, turned)
            : v,
      ),
    });
  };

  const remove = () => {
    if (sel === undefined) return;
    const u = draft.units[sel];
    if (u.extra) {
      apply({
        units: draft.units.filter((_, j) => j !== sel),
        unplaced: draft.unplaced,
      });
      setSel(undefined);
      return;
    }
    const multi = draft.units.some(
      (v) => v.itemId === u.itemId && v.size === "L-run",
    );
    const gone = new Set<number>(
      multi
        ? draft.units.flatMap((v, j) => (v.itemId === u.itemId ? [j] : []))
        : [sel],
    );
    const lastOfItem = draft.units.every(
      (v, j) => v.itemId !== u.itemId || gone.has(j),
    );
    if (lastOfItem)
      draft.units.forEach(
        (v, j) => v.kind === "overlay" && v.anchor === u.itemId && gone.add(j),
      );
    const out: Unplaced[] = [];
    const seen = new Set<string>();
    gone.forEach((j) => {
      const v = draft.units[j];
      if (v.size === "L-run") return;
      const key = v.itemId + (v.kind === "floor" && !multi ? j : "");
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        itemId: v.itemId,
        name: v.name,
        size: v.size,
        reason: "Removed from the layout. Place it again or confirm on site.",
      });
    });
    apply({
      units: draft.units.filter((_, j) => !gone.has(j)),
      unplaced: [...draft.unplaced, ...out],
    });
    setSel(undefined);
  };

  const placeBack = (k: number) => {
    const un = draft.unplaced[k];
    const item = ITEMS.find((i) => i.id === un.itemId);
    const val = item?.tiers[tier];
    if (!item || !Array.isArray(val) || item.place === "overlay") {
      setMsg(
        "That item has no place on the floor. It will be listed as confirmed on site.",
      );
      return;
    }
    const len =
      item.place === "seat" ? Math.min(Math.max(val[0], val[1]), 7) : val[0];
    const spot = findSpot(room, draft.units, len, item.depth);
    const rect = spot ?? {
      x: Math.max(0, (room.w - len) / 2),
      y: Math.max(0, (room.l - item.depth) / 2),
      w: len,
      h: item.depth,
    };
    if (!spot)
      setMsg(
        "No clear space found, so it was put in the middle. Drag it where you want it.",
      );
    const n =
      draft.units.find((v) => v.itemId === item.id)?.n ??
      Math.max(0, ...draft.units.map((v) => v.n)) + 1;
    const unit: PlacedUnit = {
      ...rect,
      n,
      itemId: item.id,
      name: item.name,
      size: fmtSize(val),
      kind: "floor",
    };
    // bring back anything that sat on it (panelling, cabinets)
    const back: PlacedUnit[] = [];
    const still: Unplaced[] = [];
    draft.unplaced.forEach((o, j) => {
      if (j === k) return;
      const oi = ITEMS.find((i) => i.id === o.itemId);
      const ov = oi?.tiers[tier];
      if (
        oi &&
        oi.place === "overlay" &&
        oi.anchor === item.id &&
        Array.isArray(ov)
      ) {
        back.push({
          ...stripFor(room, rect, ov[0], oi.depth),
          n:
            draft.units.find((v) => v.itemId === oi.id)?.n ??
            Math.max(n, ...draft.units.map((v) => v.n)) + 1 + back.length,
          itemId: oi.id,
          name: oi.name,
          size: fmtSize(ov),
          kind: "overlay",
          anchor: item.id,
        });
      } else still.push(o);
    });
    apply({ units: [...draft.units, unit, ...back], unplaced: still });
    setSel(draft.units.length);
  };

  /** Units that could be added by hand: anything with a size that is not already in this room. */
  const canAdd = ITEMS.filter((i) => {
    const v = i.tiers[tier];
    return (
      Array.isArray(v) &&
      i.place !== "overlay" &&
      i.place !== "counter" &&
      i.place !== "none" &&
      !draft.units.some((x) => x.itemId === i.id) &&
      !draft.unplaced.some((x) => x.itemId === i.id)
    );
  });

  const addExtra = () => {
    const item = canAdd.find((i) => i.id === addId);
    const val = item?.tiers[tier];
    if (!item || !Array.isArray(val)) return;
    const len =
      item.place === "seat" ? Math.min(Math.max(val[0], val[1]), 7) : val[0];
    const spot = findSpot(room, draft.units, len, item.depth);
    const rect = spot ?? {
      x: Math.max(0, (room.w - len) / 2),
      y: Math.max(0, (room.l - item.depth) / 2),
      w: len,
      h: item.depth,
    };
    setMsg(
      spot
        ? ""
        : "No clear space found, so it was put in the middle. Drag it where you want it.",
    );
    const inPackage = itemsFor(room.type, tier).some((i) => i.id === item.id);
    const n = Math.max(0, ...draft.units.map((v) => v.n)) + 1;
    const unit: PlacedUnit = {
      ...rect,
      n,
      itemId: item.id,
      name: item.name,
      size: fmtSize(val),
      kind: "floor",
      ...(inPackage ? {} : { extra: true }),
    };
    apply({ units: [...draft.units, unit], unplaced: draft.unplaced });
    setSel(draft.units.length);
    setAddId("");
  };

  const checks = geometryChecks(room, draft.units);
  const bad = badUnits(room, draft.units);
  const u = sel !== undefined ? draft.units[sel] : undefined;

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        const k: Record<string, [number, number]> = {
          ArrowLeft: [-0.5, 0],
          ArrowRight: [0.5, 0],
          ArrowUp: [0, -0.5],
          ArrowDown: [0, 0.5],
        };
        if (k[e.key] && sel !== undefined) {
          e.preventDefault();
          nudge(...k[e.key]);
        } else if (
          (e.key === "Delete" || e.key === "Backspace") &&
          sel !== undefined
        ) {
          e.preventDefault();
          remove();
        }
      }}
      className="outline-none"
    >
      <p className="mb-2 text-sm text-grey">
        Drag a unit, or tap it and use the arrows. Units snap to 0.5 ft and to
        walls. Red outline means a rule is broken.
      </p>
      <RoomPlan
        room={room}
        units={draft.units}
        selected={sel}
        bad={bad}
        onUnitDown={onDown}
        svgRef={svgRef}
      />

      <div className="mt-3 rounded-xl bg-zebra2 p-3">
        {u ? (
          <>
            <div className="mb-2 text-sm font-semibold text-navy">
              {u.n}. {u.name}{" "}
              <span className="font-normal text-grey">
                {u.size === "L-run" ? "" : u.size}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="grid grid-cols-3 gap-1" aria-label="Move">
                <span />
                <Btn label="Move up" onClick={() => nudge(0, -0.5)}>
                  ↑
                </Btn>
                <span />
                <Btn label="Move left" onClick={() => nudge(-0.5, 0)}>
                  ←
                </Btn>
                <Btn label="Move down" onClick={() => nudge(0, 0.5)}>
                  ↓
                </Btn>
                <Btn label="Move right" onClick={() => nudge(0.5, 0)}>
                  →
                </Btn>
              </div>
              <button className="btn btn-ghost !min-h-10" onClick={rotate}>
                Rotate 90°
              </button>
              <button
                className="btn btn-ghost !min-h-10 text-no"
                onClick={remove}
              >
                Remove
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-grey">
            Select a unit to move, rotate or remove it.
          </p>
        )}
        {msg && <p className="mt-2 text-sm text-[#b45309]">{msg}</p>}
      </div>

      {draft.unplaced.length > 0 && (
        <div className="mt-3 rounded-lg bg-[#fff4e5] p-3 text-sm">
          <b>Not in the layout</b>
          <ul className="mt-1 space-y-1">
            {draft.unplaced.map((x, k) => (
              <li key={k} className="flex items-center justify-between gap-2">
                <span>
                  {x.name} {x.size}
                </span>
                <button
                  className="btn btn-ghost !min-h-8 !px-3 text-xs"
                  onClick={() => placeBack(k)}
                >
                  Place in room
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 rounded-lg border border-[#e6e0d8] p-3 text-sm">
        <b>Add a unit</b>
        <p className="mt-0.5 text-xs text-grey">
          Add a unit to this room. One that is not in this room&apos;s package
          is marked Extra and is not covered by the package price.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <select
            className="field min-w-0 flex-1"
            aria-label="Unit to add"
            value={addId}
            onChange={(e) => setAddId(e.target.value)}
          >
            <option value="">Choose a unit…</option>
            {Array.from(new Set(canAdd.map((i) => i.section))).map((sec) => (
              <optgroup key={sec} label={sec}>
                {canAdd
                  .filter((i) => i.section === sec)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} {fmtSize(i.tiers[tier])}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button
            className="btn btn-ghost !min-h-10"
            disabled={!addId}
            onClick={addExtra}
          >
            Add to room
          </button>
        </div>
      </div>

      <ul className="mt-3 space-y-0.5 text-xs">
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? "text-ok" : "text-no"}>
            {c.ok ? "✓" : "✗"} {c.label}
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap justify-between gap-2">
        <button
          className="btn btn-ghost !min-h-10"
          onClick={onReset}
          disabled={!edited}
        >
          Reset to automatic layout
        </button>
        <button className="btn btn-primary !min-h-10" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}

function Btn({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      className="btn btn-ghost !min-h-10 !min-w-10 !px-0"
      onClick={onClick}
      aria-label={label}
    >
      {children}
    </button>
  );
}
