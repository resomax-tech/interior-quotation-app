"use client";

import { useState } from "react";
import { LuArrowLeftRight, LuTrash2, LuTriangleAlert } from "react-icons/lu";
import Field, { inputClass } from "@/components/Field";
import { ROOM_TYPES, type RoomTypeKey } from "@/lib/catalog";
import { WALLS, wallLength, type Opening, type Wall } from "@/lib/placement";
import type { Room } from "@/lib/quoteStore";
import { formatFeet, parseFeet, parseSizePair } from "@/lib/units";

interface Props {
  room: Room;
  others: Room[];
  showGrid: boolean;
  onShowGrid: (value: boolean) => void;
  onChange: (patch: Partial<Omit<Room, "id">>) => void;
  onDelete: () => void;
  /** Plan pixels per foot used to resize the box when a size is typed (null = keep the box). */
  resizeScale: number | null;
  planSize: { w: number; h: number };
}

/** A name that was made from a room type (so it may follow the type when that changes). */
function isAutoName(name: string): boolean {
  return (
    name.trim() === "" ||
    ROOM_TYPES.some((t) => name === t.label || name.startsWith(t.label + " "))
  );
}

function clampNum(text: string, min: number, max: number, fallback: number): number {
  const n = Number(text);
  return Number.isFinite(n) && text.trim() !== "" ? Math.min(max, Math.max(min, n)) : fallback;
}

export function defaultName(type: RoomTypeKey, others: Room[]): string {
  const label = ROOM_TYPES.find((t) => t.key === type)!.label;
  const same = others.filter((r) => r.type === type).length;
  return same > 0 ? `${label} ${same + 1}` : label;
}

export default function RoomPanel({ room, others, showGrid, onShowGrid, onChange, onDelete, resizeScale, planSize }: Props) {
  const [error, setError] = useState<string | null>(null);

  const sx = room.w / room.ftW;
  const sy = room.h / room.ftH;
  const avg = (sx + sy) / 2;
  const skewed = room.sizeSet && Math.abs(sx - sy) / avg > 0.15;

  /** Sets the real size and, when a scale is known, resizes the box to that size about its centre. */
  function applySize(ftW: number, ftH: number) {
    const patch: Partial<Omit<Room, "id">> = { ftW, ftH, sizeSet: true, autoSize: false };
    if (resizeScale) {
      const w = Math.min(planSize.w, ftW * resizeScale);
      const h = Math.min(planSize.h, ftH * resizeScale);
      patch.w = w;
      patch.h = h;
      patch.x = Math.min(planSize.w - w, Math.max(0, room.x + room.w / 2 - w / 2));
      patch.y = Math.min(planSize.h - h, Math.max(0, room.y + room.h / 2 - h / 2));
    }
    onChange(patch);
  }

  function commitSize(axis: "ftW" | "ftH", text: string) {
    const pair = parseSizePair(text);
    if (pair) {
      setError(null);
      applySize(pair[0], pair[1]);
      return;
    }
    const value = parseFeet(text);
    if (value === null) {
      setError("Type a length like 11'6\" or 11.5 (between 1 and 60 ft).");
      return;
    }
    setError(null);
    applySize(axis === "ftW" ? value : room.ftW, axis === "ftH" ? value : room.ftH);
  }

  function changeType(type: RoomTypeKey) {
    const patch: Partial<Omit<Room, "id">> = { type };
    if (isAutoName(room.name)) patch.name = defaultName(type, others);
    onChange(patch);
  }

  function patchOpening(id: string, patch: Partial<Opening>) {
    onChange({ openings: room.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  }

  function addOpening(kind: Opening["kind"]) {
    // Start centred on the first wall with no opening yet (then one without this kind).
    const wall =
      WALLS.find((w) => !room.openings.some((o) => o.wall === w)) ??
      WALLS.find((w) => !room.openings.some((o) => o.kind === kind && o.wall === w)) ??
      "top";
    const width = kind === "door" ? 3 : 4;
    const id = Math.random().toString(36).slice(2, 10);
    onChange({ openings: [...room.openings, { id, kind, wall, at: wallLength(room, wall) / 2, width }] });
  }

  const sizeInput = (axis: "ftW" | "ftH", label: string) => (
    <Field label={label} required>
      <input
        // A new key resets the text whenever the stored value changes (swap, paste, other room).
        key={`${room.id}-${axis}-${room.ftW}-${room.ftH}-${room.sizeSet}`}
        defaultValue={room.sizeSet ? formatFeet(room[axis]) : ""}
        placeholder={`e.g. ${formatFeet(room[axis])}`}
        className={inputClass}
        inputMode="text"
        onBlur={(e) => {
          if (e.target.value.trim() !== "") commitSize(axis, e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </Field>
  );

  return (
    <div className="space-y-5">
      <Field label="Room type">
        <select
          className={inputClass}
          value={room.type}
          onChange={(e) => changeType(e.target.value as RoomTypeKey)}
        >
          {ROOM_TYPES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Name">
        <input
          className={inputClass}
          value={room.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </Field>

      <div>
        <p className="mb-2 text-xs uppercase tracking-[0.15em] text-primary/70">
          Real size from the plan
        </p>
        <div className="grid grid-cols-2 gap-3">
          {sizeInput("ftW", "Width (across)")}
          {sizeInput("ftH", "Length (down)")}
        </div>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        {!room.sizeSet && (
          <p className="mt-2 text-xs font-light text-accent">
            Type the size printed on the plan, e.g. 11&apos;0&quot; or 11.5. You can also paste
            both, like 11&apos;0&quot; x 10&apos;6&quot;.
          </p>
        )}
        <button
          type="button"
          onClick={() => onChange({ ftW: room.ftH, ftH: room.ftW, autoSize: false })}
          className="mt-3 flex items-center gap-2 text-xs uppercase tracking-[0.1em] text-primary/70 hover:text-accent"
        >
          <LuArrowLeftRight /> Swap width and length
        </button>
      </div>

      {room.sizeSet && (
        <div className="rounded-xl bg-copperfield-50 p-4 text-sm font-light text-primary/80">
          <p>
            <span className="font-medium text-primary">Scale:</span> 1 ft ≈ {avg.toFixed(1)} px on the plan
          </p>
          <p className="mt-1 text-xs text-primary/60">
            Across {sx.toFixed(1)} px/ft · down {sy.toFixed(1)} px/ft
          </p>
          {skewed && (
            <p className="mt-2 flex items-start gap-2 text-xs text-accent">
              <LuTriangleAlert className="mt-0.5 shrink-0" />
              The box proportions differ from the real size. Resize the box to the room walls, or
              swap width and length.
            </p>
          )}
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-primary/80">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => onShowGrid(e.target.checked)}
              className="accent-[#122a45]"
            />
            Show a 1 ft grid to check the scale
          </label>
        </div>
      )}

      <div>
        <p className="mb-2 text-xs uppercase tracking-[0.15em] text-primary/70">Doors and windows</p>
        <p className="mb-3 text-xs font-light text-primary/60">
          Easiest: use the Door or Window button above the plan, then click the wall. Drag a door or
          window on the plan to move it. The boxes below are for fine tuning (position is measured
          from the left end of the top and bottom walls, or the top end of the left and right walls).
        </p>
        <ul className="space-y-2">
          {room.openings.map((o) => (
            <li key={o.id} className="rounded-lg border border-primary/15 p-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-primary">
                  {o.kind === "door" ? "Door" : "Window"}
                </span>
                <select
                  aria-label="Wall"
                  className={`${inputClass} !py-1 text-xs`}
                  value={o.wall}
                  onChange={(e) => patchOpening(o.id, { wall: e.target.value as Wall })}
                >
                  {WALLS.map((w) => (
                    <option key={w} value={w}>
                      {w[0].toUpperCase() + w.slice(1)} wall
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label={`Remove ${o.kind}`}
                  onClick={() => onChange({ openings: room.openings.filter((x) => x.id !== o.id) })}
                  className="text-primary/50 hover:text-red-600"
                >
                  <LuTrash2 />
                </button>
              </div>
              {o.kind === "door" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => patchOpening(o.id, { swing: (o.swing ?? "in") === "in" ? "out" : "in" })}
                    className="flex items-center gap-1.5 rounded-md border border-primary/25 px-2 py-1 text-[11px] uppercase tracking-[0.08em] text-primary hover:border-accent hover:text-accent"
                  >
                    <LuArrowLeftRight /> Opens {(o.swing ?? "in") === "in" ? "inside" : "outside"}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchOpening(o.id, { hinge: (o.hinge ?? "start") === "start" ? "end" : "start" })}
                    className="flex items-center gap-1.5 rounded-md border border-primary/25 px-2 py-1 text-[11px] uppercase tracking-[0.08em] text-primary hover:border-accent hover:text-accent"
                  >
                    <LuArrowLeftRight /> Flip hinge side
                  </button>
                </div>
              )}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-primary/60">
                  Position (ft)
                  <input
                    type="number"
                    min={0}
                    max={wallLength(room, o.wall)}
                    step={0.5}
                    value={o.at}
                    onChange={(e) => patchOpening(o.id, { at: clampNum(e.target.value, 0, wallLength(room, o.wall), o.at) })}
                    className={`${inputClass} !py-1 text-xs`}
                  />
                </label>
                <label className="text-[11px] text-primary/60">
                  Width (ft)
                  <input
                    type="number"
                    min={1}
                    max={12}
                    step={0.5}
                    value={o.width}
                    onChange={(e) => patchOpening(o.id, { width: clampNum(e.target.value, 1, 12, o.width) })}
                    className={`${inputClass} !py-1 text-xs`}
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => addOpening("door")}
            className="rounded-md border border-primary/25 px-3 py-2 text-xs uppercase tracking-[0.1em] text-primary hover:border-accent hover:text-accent"
          >
            + Door
          </button>
          <button
            type="button"
            onClick={() => addOpening("window")}
            className="rounded-md border border-primary/25 px-3 py-2 text-xs uppercase tracking-[0.1em] text-primary hover:border-accent hover:text-accent"
          >
            + Window
          </button>
        </div>
      </div>

      <Field label="Main wall (bed, TV unit, kitchen counter)">
        <select
          className={inputClass}
          value={room.mainWall ?? ""}
          onChange={(e) => onChange({ mainWall: (e.target.value || null) as Wall | null })}
        >
          <option value="">Automatic</option>
          {WALLS.map((w) => (
            <option key={w} value={w}>
              {w[0].toUpperCase() + w.slice(1)} wall
            </option>
          ))}
        </select>
      </Field>

      <Field label="Wall thickness (ft) - units stay this far from the box edge">
        <input
          type="number"
          min={0}
          max={2}
          step={0.25}
          value={room.wallInset ?? 0.5}
          onChange={(e) => onChange({ wallInset: clampNum(e.target.value, 0, 2, room.wallInset ?? 0.5) })}
          className={inputClass}
        />
      </Field>

      <div>
        <p className="mb-2 text-xs uppercase tracking-[0.15em] text-primary/70">Keep walls free</p>
        <p className="mb-2 text-xs font-light text-primary/60">
          Tick a wall that already has furniture drawn on the plan (sofa, bed, etc.). No units will be placed on it.
        </p>
        <div className="flex flex-wrap gap-3">
          {WALLS.map((w) => (
            <label key={w} className="flex cursor-pointer items-center gap-2 text-xs text-primary/80">
              <input
                type="checkbox"
                checked={room.blockedWalls.includes(w)}
                onChange={(e) =>
                  onChange({
                    blockedWalls: e.target.checked
                      ? [...room.blockedWalls, w]
                      : room.blockedWalls.filter((x) => x !== w),
                  })
                }
                className="accent-[#122a45]"
              />
              {w[0].toUpperCase() + w.slice(1)}
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onDelete}
        className="flex items-center gap-2 rounded-md border border-primary/25 px-3 py-2 text-xs uppercase tracking-[0.1em] text-primary hover:border-red-500 hover:text-red-600"
      >
        <LuTrash2 /> Delete room
      </button>
    </div>
  );
}
