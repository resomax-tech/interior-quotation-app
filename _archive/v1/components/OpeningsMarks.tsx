import type { Opening, Wall } from "@/lib/placement";
import type { Room } from "@/lib/quoteStore";

interface Props {
  room: Pick<Room, "openings" | "ftW" | "ftH">;
  /** The room's rectangle on the plan, in plan pixels. */
  rect: { x: number; y: number; w: number; h: number };
  /** 1 / zoom, so marks keep the same thickness on screen. */
  k: number;
  /** When set, doors and windows can be grabbed (to drag them along the wall). */
  onGrab?: (e: React.PointerEvent, opening: Opening) => void;
}

interface P {
  x: number;
  y: number;
}

/** Direction along each wall (its start to its end) and the direction into the room. */
const ALONG: Record<Wall, P> = {
  top: { x: 1, y: 0 },
  bottom: { x: 1, y: 0 },
  left: { x: 0, y: 1 },
  right: { x: 0, y: 1 },
};
const INTO: Record<Wall, P> = {
  top: { x: 0, y: 1 },
  bottom: { x: 0, y: -1 },
  left: { x: 1, y: 0 },
  right: { x: -1, y: 0 },
};

/** Doors (with their swing) and windows, drawn on the walls of a room. */
export default function OpeningsMarks({ room, rect, k, onGrab }: Props) {
  const sx = rect.w / room.ftW;
  const sy = rect.h / room.ftH;

  return (
    <g style={{ pointerEvents: onGrab ? undefined : "none" }}>
      {room.openings.map((o) => {
        const horizontal = o.wall === "top" || o.wall === "bottom";
        const per = horizontal ? sx : sy; // plan pixels per foot along this wall
        const len = o.width * per;
        const a = ALONG[o.wall];
        const n = INTO[o.wall];
        const wallPoint: P = {
          x: o.wall === "left" ? rect.x : o.wall === "right" ? rect.x + rect.w : rect.x,
          y: o.wall === "top" ? rect.y : o.wall === "bottom" ? rect.y + rect.h : rect.y,
        };
        const startOffset = (o.at - o.width / 2) * per;
        const s: P = { x: wallPoint.x + a.x * startOffset, y: wallPoint.y + a.y * startOffset };
        const e: P = { x: s.x + a.x * len, y: s.y + a.y * len };
        const isDoor = o.kind === "door";
        // Not a room colour on purpose: navy for doors, white-with-navy-outline for windows.
        const color = "#122a45";
        const t = 5 * k;

        // The opening itself: a thick bar on the wall line.
        const bar = { x: Math.min(s.x, e.x) - (a.x === 0 ? t / 2 : 0), y: Math.min(s.y, e.y) - (a.y === 0 ? t / 2 : 0) };
        const barW = a.x === 0 ? t : len;
        const barH = a.y === 0 ? t : len;

        return (
          <g key={o.id}>
            {/* white halo so the mark stands out from the room fill and the wall line */}
            <rect
              x={bar.x}
              y={bar.y}
              width={barW}
              height={barH}
              fill="none"
              stroke="#ffffff"
              strokeWidth={4}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: "none" }}
            />
            <rect
              x={bar.x}
              y={bar.y}
              width={barW}
              height={barH}
              fill={isDoor ? color : "#ffffff"}
              stroke={color}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: "none" }}
            />
            {!isDoor && (
              // a thin line down the middle of a window, as on architectural plans
              <line
                x1={a.x === 0 ? bar.x + barW / 2 : bar.x}
                y1={a.y === 0 ? bar.y + barH / 2 : bar.y}
                x2={a.x === 0 ? bar.x + barW / 2 : bar.x + barW}
                y2={a.y === 0 ? bar.y + barH / 2 : bar.y + barH}
                stroke={color}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                style={{ pointerEvents: "none" }}
              />
            )}
            {isDoor && <DoorSwing o={o} s={s} e={e} n={n} len={len} color={color} />}
            {onGrab && (
              // A wider invisible target so a thin door or window is easy to grab.
              <rect
                x={bar.x - (a.x === 0 ? 7 * k : 0)}
                y={bar.y - (a.y === 0 ? 7 * k : 0)}
                width={barW + (a.x === 0 ? 14 * k : 0)}
                height={barH + (a.y === 0 ? 14 * k : 0)}
                fill="transparent"
                style={{ pointerEvents: "all", cursor: horizontal ? "ew-resize" : "ns-resize" }}
                onPointerDown={(ev) => onGrab(ev, o)}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

/** The door leaf and the quarter circle it sweeps; flips with `swing` and `hinge`. */
function DoorSwing({ o, s, e, n, len, color }: { o: Opening; s: P; e: P; n: P; len: number; color: string }) {
  const hingeAtStart = (o.hinge ?? "start") === "start";
  const hingeP = hingeAtStart ? s : e;
  const closedP = hingeAtStart ? e : s;
  const sign = (o.swing ?? "in") === "in" ? 1 : -1;
  const open: P = { x: hingeP.x + n.x * sign * len, y: hingeP.y + n.y * sign * len };
  // SVG's y axis points down, so a positive cross product is a clockwise sweep.
  const d: P = { x: closedP.x - hingeP.x, y: closedP.y - hingeP.y };
  const m: P = { x: open.x - hingeP.x, y: open.y - hingeP.y };
  const sweep = d.x * m.y - d.y * m.x > 0 ? 1 : 0;

  return (
    <>
      <path
        d={`M ${hingeP.x} ${hingeP.y} L ${closedP.x} ${closedP.y} A ${len} ${len} 0 0 ${sweep} ${open.x} ${open.y} Z`}
        fill={color}
        fillOpacity={0.08}
        stroke={color}
        strokeWidth={1}
        strokeDasharray="3 3"
        vectorEffect="non-scaling-stroke"
        style={{ pointerEvents: "none" }}
      />
      <line
        x1={hingeP.x}
        y1={hingeP.y}
        x2={open.x}
        y2={open.y}
        stroke={color}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        style={{ pointerEvents: "none" }}
      />
    </>
  );
}
