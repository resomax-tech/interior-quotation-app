import { ROOM_TYPES } from "@/lib/catalog";
import type { RoomPlacement } from "@/lib/placement";
import { insetOf, type Room } from "@/lib/quoteStore";
import { formatFeet } from "@/lib/units";
import type { OverlayContext } from "@/components/PlanCanvas";
import OpeningsMarks from "@/components/OpeningsMarks";

interface Props {
  rooms: Room[];
  placements: RoomPlacement[];
  ctx: OverlayContext;
  showNames?: boolean;
  showOverhead?: boolean;
}

/** Draws each room outline and the units placed in it, at the room's own scale. */
export default function UnitsOverlay({ rooms, placements, ctx, showNames = true, showOverhead = true }: Props) {
  const k = 1 / ctx.scale; // keeps text and strokes the same size on screen at any zoom
  const numbers = unitNumbers(placements, rooms);

  return (
    <g>
      {rooms.map((room) => {
        const color = ROOM_TYPES.find((t) => t.key === room.type)?.color ?? "#555";
        const placement = placements.find((p) => p.roomId === room.id);
        const sx = room.w / room.ftW;
        const sy = room.h / room.ftH;
        const inset = insetOf(room);

        return (
          <g key={room.id}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              fill={color}
              fillOpacity={0.06}
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
            <text x={room.x} y={room.y - 5 * k} fontSize={11 * k} fill={color} fontWeight={600} stroke="#ffffff" strokeWidth={3 * k} paintOrder="stroke">
              {room.name} · {formatFeet(room.ftW)} × {formatFeet(room.ftH)}
            </text>

            <OpeningsMarks room={room} rect={room} k={k} />

            {placement?.units.map((u) => {
              if (!showOverhead && (u.kind === "over" || u.kind === "loft")) return null;
              const x = room.x + (u.x + inset) * sx;
              const y = room.y + (u.y + inset) * sy;
              const w = u.w * sx;
              const h = u.h * sy;
              const drawn = u.kind === "floor";
              const n = numbers.get(u.id) ?? null;
              const onScreenW = w * ctx.scale;
              const onScreenH = h * ctx.scale;
              const showName = showNames && drawn && onScreenW > 70 && onScreenH > 16;
              return (
                <g key={u.id}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill={drawn ? color : u.kind === "panel" ? "#122a45" : "none"}
                    fillOpacity={drawn ? 0.35 : u.kind === "panel" ? 0.55 : 0}
                    stroke={u.kind === "panel" ? "#122a45" : color}
                    strokeWidth={u.kind === "over" || u.kind === "loft" ? 1.5 : 1.25}
                    strokeDasharray={u.kind === "over" ? "4 3" : u.kind === "loft" ? "1 3" : undefined}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>
                      {u.label}
                      {u.quoted ? ` · ${u.quoted}` : ""}
                    </title>
                  </rect>
                  {n !== null && (
                    <>
                      <text
                        x={x + w / 2}
                        y={y + h / 2 - (showName ? 5 * k : 0)}
                        fontSize={11 * k}
                        fontWeight={700}
                        fill="#122a45"
                        textAnchor="middle"
                        dominantBaseline="central"
                      >
                        {n}
                      </text>
                      {showName && (
                        <text
                          x={x + w / 2}
                          y={y + h / 2 + 7 * k}
                          fontSize={9 * k}
                          fill="#122a45"
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          {u.label}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

/** Numbers floor units 1, 2, 3 ... across all rooms, in the same order the overlay draws them. */
export function unitNumbers(placements: RoomPlacement[], rooms: Room[]): Map<string, number> {
  const map = new Map<string, number>();
  let n = 0;
  for (const room of rooms) {
    const p = placements.find((x) => x.roomId === room.id);
    for (const u of p?.units ?? []) if (u.kind === "floor") map.set(u.id, ++n);
  }
  return map;
}
