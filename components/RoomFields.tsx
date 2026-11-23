"use client";

import { ROOM_LABEL, ROOM_TYPES } from "@/lib/catalog";
import type { Opening, Room, RoomType, Wall } from "@/lib/types";
import { Field, Num } from "./QuoteShell";

const WALLS: { v: Wall; label: string }[] = [
  { v: "N", label: "Top wall" },
  { v: "E", label: "Right wall" },
  { v: "S", label: "Bottom wall" },
  { v: "W", label: "Left wall" },
];

/** Name, size, open sides, door and windows of one room. Used on the Rooms step. */
export default function RoomFields({
  room,
  onChange,
}: {
  room: Room;
  onChange: (patch: Partial<Room>) => void;
}) {
  const doorBad =
    room.door.offset + room.door.width >
    (room.door.wall === "N" || room.door.wall === "S" ? room.w : room.l);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Room name">
          <input
            className="field"
            value={room.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </Field>
        <Field label="Room type">
          <select
            className="field"
            value={room.type}
            onChange={(e) => onChange({ type: e.target.value as RoomType })}
          >
            {ROOM_TYPES.map((t) => (
              <option key={t} value={t}>
                {ROOM_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Width, left to right (ft)">
          <Num value={room.w} onChange={(n) => onChange({ w: n })} />
        </Field>
        <Field label="Length, top to bottom (ft)">
          <Num value={room.l} onChange={(n) => onChange({ l: n })} />
        </Field>
      </div>

      <h3 className="mb-1 mt-4 text-sm font-semibold text-navy">Open sides</h3>
      <p className="mb-2 text-xs text-grey">
        Tick a side that has no wall because this room is open to the next one
        (open-plan dining and living). No units are placed against it.
      </p>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Open sides"
      >
        {WALLS.map((w) => {
          const on = (room.open ?? []).includes(w.v);
          return (
            <label
              key={w.v}
              className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ${on ? "border-brand bg-[#eef3fb] font-semibold" : "border-[#d9d3ca]"}`}
            >
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={on}
                onChange={(e) =>
                  onChange({
                    open: e.target.checked
                      ? [...(room.open ?? []), w.v]
                      : (room.open ?? []).filter((x) => x !== w.v),
                  })
                }
              />
              {w.label}
            </label>
          );
        })}
      </div>

      <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">Door</h3>
      <label className="mb-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!room.noDoor}
          onChange={(e) => onChange({ noDoor: e.target.checked })}
        />
        No door (this room is open to the next one)
      </label>
      {!room.noDoor && (
        <OpeningRow
          isDoor
          o={room.door}
          onChange={(o) => onChange({ door: o })}
        />
      )}
      {doorBad && !room.noDoor && (
        <p className="mt-1 text-sm text-no">
          The door runs past the end of that wall.
        </p>
      )}

      {(room.doors ?? []).length > 0 && (
        <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">
          Other doors
        </h3>
      )}
      <div className="mt-3 space-y-3">
        {(room.doors ?? []).map((d, i) => (
          <div key={i}>
            <OpeningRow
              o={d}
              onChange={(o) =>
                onChange({
                  doors: (room.doors ?? []).map((x, j) => (j === i ? o : x)),
                })
              }
              onRemove={() =>
                onChange({
                  doors: (room.doors ?? []).filter((_, j) => j !== i),
                })
              }
              removeLabel="Remove door"
              isDoor
            />
            {d.offset + d.width >
              (d.wall === "N" || d.wall === "S" ? room.w : room.l) && (
              <p className="mt-1 text-sm text-no">
                This door runs past the end of that wall.
              </p>
            )}
          </div>
        ))}
        <button
          className="btn btn-ghost !min-h-10 text-sm"
          onClick={() =>
            onChange({
              doors: [
                ...(room.doors ?? []),
                {
                  wall: room.door.wall === "S" ? "N" : "S",
                  offset: 2,
                  width: room.door.width,
                },
              ],
            })
          }
        >
          + Add another door
        </button>
      </div>

      <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">Windows</h3>
      <div className="space-y-3">
        {room.windows.map((w, i) => (
          <OpeningRow
            key={i}
            o={w}
            onChange={(o) =>
              onChange({
                windows: room.windows.map((x, j) => (j === i ? o : x)),
              })
            }
            onRemove={() =>
              onChange({ windows: room.windows.filter((_, j) => j !== i) })
            }
          />
        ))}
        <button
          className="btn btn-ghost !min-h-10 text-sm"
          onClick={() =>
            onChange({
              windows: [...room.windows, { wall: "N", offset: 2, width: 4 }],
            })
          }
        >
          + Add window
        </button>
      </div>
    </>
  );
}

function OpeningRow({
  o,
  onChange,
  onRemove,
  removeLabel = "Remove window",
  isDoor = false,
}: {
  o: Opening;
  onChange: (o: Opening) => void;
  onRemove?: () => void;
  removeLabel?: string;
  /** doors get hinge-side and swing-direction choices */
  isDoor?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
      <Field label="On wall">
        <select
          className="field"
          value={o.wall}
          onChange={(e) => onChange({ ...o, wall: e.target.value as Wall })}
        >
          {WALLS.map((w) => (
            <option key={w.v} value={w.v}>
              {w.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="From corner (ft)">
        <Num value={o.offset} onChange={(n) => onChange({ ...o, offset: n })} />
      </Field>
      <Field label="Width (ft)">
        <Num value={o.width} onChange={(n) => onChange({ ...o, width: n })} />
      </Field>
      {onRemove && (
        <button
          className="btn btn-ghost"
          onClick={onRemove}
          aria-label={removeLabel}
        >
          ✕
        </button>
      )}
      {isDoor && (
        <div className="col-span-full flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!o.flip}
              onChange={(e) => onChange({ ...o, flip: e.target.checked })}
            />
            Hinge on the other side
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!o.out}
              onChange={(e) => onChange({ ...o, out: e.target.checked })}
            />
            Opens outward
          </label>
        </div>
      )}
    </div>
  );
}
