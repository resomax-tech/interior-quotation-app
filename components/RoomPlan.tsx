import { doorZones } from "@/lib/placement";
import type { Opening, PlacedUnit, Room, Wall } from "@/lib/types";

const PALETTE = [
  "#cfe0f7",
  "#f6dcc9",
  "#d6ecd9",
  "#e9d7f1",
  "#f7ecb8",
  "#d3eaf0",
  "#f3d3d3",
  "#dfe3c8",
  "#e2d6c6",
];
const S = 32; // px per foot
const DEFAULT_MARGIN = 2; // margin in feet for dimension labels
const WALL = 0.3;

function wallPoint(room: Room, o: Opening, t: number): [number, number] {
  switch (o.wall) {
    case "N":
      return [t, 0];
    case "S":
      return [t, room.l];
    case "W":
      return [0, t];
    case "E":
      return [room.w, t];
  }
}
const normal: Record<Wall, [number, number]> = {
  N: [0, 1],
  S: [0, -1],
  W: [1, 0],
  E: [-1, 0],
};

export default function RoomPlan({
  room,
  units,
  showZone = true,
  label = true,
  margin = DEFAULT_MARGIN,
  selected,
  bad,
  onUnitDown,
  onOpening,
  svgRef,
}: {
  room: Room;
  units: PlacedUnit[];
  showZone?: boolean;
  label?: boolean;
  /** blank space around the room in feet; the PDF uses a tight one so the drawing fills its box */
  margin?: number;
  selected?: number;
  bad?: Set<number>;
  onUnitDown?: (i: number, e: React.PointerEvent<SVGGElement>) => void;
  /** when given, the door and windows can be dragged along the walls (and to another wall); called with the new position */
  onOpening?: (which: "door" | `door${number}` | number, o: Opening) => void;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  const M = margin;
  const W = (room.w + M * 2) * S;
  const H = (room.l + M * 2) * S;
  const px = (v: number) => (v + M) * S;
  const dz = doorZones(room);

  const allDoors = [room.door, ...(room.doors ?? [])];
  /** the gap, leaf and swing of one door */
  const doorShape = (d: Opening, key: string) => {
    const a = wallPoint(room, d, d.offset);
    const b = wallPoint(room, d, d.offset + d.width);
    const n = normal[d.wall];
    // the hinge is at one end of the gap; the leaf swings into the room, or out of it when `out` is set
    const hinge = d.flip ? b : a;
    const free = d.flip ? a : b;
    const k = d.out ? -1 : 1;
    const tip: [number, number] = [
      hinge[0] + n[0] * d.width * k,
      hinge[1] + n[1] * d.width * k,
    ];
    const cross =
      (free[0] - hinge[0]) * (tip[1] - hinge[1]) -
      (free[1] - hinge[1]) * (tip[0] - hinge[0]);
    const sweep = cross > 0 ? 1 : 0;
    return (
      <g key={key}>
        <line
          x1={px(a[0])}
          y1={px(a[1])}
          x2={px(b[0])}
          y2={px(b[1])}
          stroke="#fff"
          strokeWidth={WALL * S + 2}
        />
        <line
          x1={px(hinge[0])}
          y1={px(hinge[1])}
          x2={px(tip[0])}
          y2={px(tip[1])}
          stroke="#58595c"
          strokeWidth={2}
        />
        <path
          d={`M ${px(free[0])} ${px(free[1])} A ${d.width * S} ${d.width * S} 0 0 ${sweep} ${px(tip[0])} ${px(tip[1])}`}
          fill="none"
          stroke="#58595c"
          strokeDasharray="3 3"
        />
      </g>
    );
  };

  /** pointer handlers that move one opening to wherever the pointer is: nearest wall, snapped to half a foot */
  const dragOf = (which: "door" | `door${number}` | number, o: Opening) => {
    const move = (e: React.PointerEvent<SVGGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const svg = e.currentTarget.ownerSVGElement;
      if (!svg || !onOpening) return;
      const r = svg.getBoundingClientRect();
      const x = ((e.clientX - r.left) * (W / r.width)) / S - M;
      const y = ((e.clientY - r.top) * (H / r.height)) / S - M;
      const dist: [Wall, number][] = [
        ["N", Math.abs(y)],
        ["S", Math.abs(y - room.l)],
        ["W", Math.abs(x)],
        ["E", Math.abs(x - room.w)],
      ];
      const wall = dist.reduce((m, d) => (d[1] < m[1] ? d : m))[0];
      const len = wall === "N" || wall === "S" ? room.w : room.l;
      const along = wall === "N" || wall === "S" ? x : y;
      const offset = Math.max(
        0,
        Math.min(
          Math.round((along - o.width / 2) * 2) / 2,
          Math.max(0, len - o.width),
        ),
      );
      if (wall !== o.wall || offset !== o.offset)
        onOpening(which, { ...o, wall, offset });
    };
    return {
      onPointerDown: (e: React.PointerEvent<SVGGElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
      },
      onPointerMove: move,
      style: { cursor: "grab", touchAction: "none" } as const,
    };
  };
  /** the grip drawn in the middle of a draggable opening, with a wide invisible area around the opening to grab */
  /** pointer handlers for one end of an opening: dragging it changes the width (and, for the start end, the position) along the same wall */
  const endOf = (
    which: "door" | `door${number}` | number,
    o: Opening,
    end: "start" | "finish",
  ) => ({
    onPointerDown: (e: React.PointerEvent<SVGGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    },
    onPointerMove: (e: React.PointerEvent<SVGGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const svg = e.currentTarget.ownerSVGElement;
      if (!svg || !onOpening) return;
      const r = svg.getBoundingClientRect();
      const x = ((e.clientX - r.left) * (W / r.width)) / S - M;
      const y = ((e.clientY - r.top) * (H / r.height)) / S - M;
      const len = o.wall === "N" || o.wall === "S" ? room.w : room.l;
      const along =
        Math.round((o.wall === "N" || o.wall === "S" ? x : y) * 2) / 2;
      const MIN = 1;
      let offset = o.offset;
      let width = o.width;
      if (end === "finish") {
        width = Math.max(MIN, Math.min(along - o.offset, len - o.offset));
      } else {
        const stop = o.offset + o.width;
        offset = Math.max(0, Math.min(along, stop - MIN));
        width = stop - offset;
      }
      if (offset !== o.offset || width !== o.width)
        onOpening(which, { ...o, offset, width });
    },
    style: { cursor: "ew-resize", touchAction: "none" } as const,
  });
  const grip = (which: "door" | `door${number}` | number, o: Opening) => {
    const p1 = wallPoint(room, o, o.offset);
    const p2 = wallPoint(room, o, o.offset + o.width);
    const c = wallPoint(room, o, o.offset + o.width / 2);
    return (
      <g key={"grip" + which} {...dragOf(which, o)}>
        <line
          x1={px(p1[0])}
          y1={px(p1[1])}
          x2={px(p2[0])}
          y2={px(p2[1])}
          stroke="transparent"
          strokeWidth={30}
          strokeLinecap="round"
          pointerEvents="stroke"
        />
        <circle
          cx={px(c[0])}
          cy={px(c[1])}
          r={7}
          fill="#194994"
          stroke="#fff"
          strokeWidth={2}
        />
        {(["start", "finish"] as const).map((end) => {
          const p = end === "start" ? p1 : p2;
          return (
            <g key={end} {...endOf(which, o, end)}>
              <circle cx={px(p[0])} cy={px(p[1])} r={11} fill="transparent" />
              <rect
                x={px(p[0]) - 4}
                y={px(p[1]) - 4}
                width={8}
                height={8}
                fill="#fff"
                stroke="#194994"
                strokeWidth={2}
              />
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      style={onUnitDown ? { touchAction: "none" } : undefined}
      role="img"
      aria-label={`${room.name} layout, ${room.w} by ${room.l} feet`}
    >
      <rect x={0} y={0} width={W} height={H} fill="#fff" />
      {/* floor grid every 5 ft */}
      {Array.from({ length: Math.floor(room.w / 5) + 1 }, (_, i) => (
        <line
          key={"gx" + i}
          x1={px(i * 5)}
          y1={px(0)}
          x2={px(i * 5)}
          y2={px(room.l)}
          stroke="#eee"
        />
      ))}
      {Array.from({ length: Math.floor(room.l / 5) + 1 }, (_, i) => (
        <line
          key={"gy" + i}
          x1={px(0)}
          y1={px(i * 5)}
          x2={px(room.w)}
          y2={px(i * 5)}
          stroke="#eee"
        />
      ))}
      <rect
        x={px(0)}
        y={px(0)}
        width={room.w * S}
        height={room.l * S}
        fill="none"
        stroke="#231f20"
        strokeWidth={WALL * S}
      />

      {/* sides that are open to the next room: no wall, drawn as a dashed line */}
      {(room.open ?? []).map((w) => {
        const p1 = wallPoint(room, { wall: w, offset: 0, width: 0 }, 0);
        const p2 = wallPoint(
          room,
          { wall: w, offset: 0, width: 0 },
          w === "N" || w === "S" ? room.w : room.l,
        );
        return (
          <g key={"open" + w}>
            <line
              x1={px(p1[0])}
              y1={px(p1[1])}
              x2={px(p2[0])}
              y2={px(p2[1])}
              stroke="#fff"
              strokeWidth={WALL * S + 2}
            />
            <line
              x1={px(p1[0])}
              y1={px(p1[1])}
              x2={px(p2[0])}
              y2={px(p2[1])}
              stroke="#9ca3af"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          </g>
        );
      })}

      {showZone &&
        dz.map((z, i) => (
          <rect
            key={"dz" + i}
            x={px(z.x)}
            y={px(z.y)}
            width={z.w * S}
            height={z.h * S}
            fill="#01b45614"
            stroke="#01b456"
            strokeDasharray="4 3"
          />
        ))}

      {/* windows */}
      {room.windows.map((w, i) => {
        const p1 = wallPoint(room, w, w.offset);
        const p2 = wallPoint(room, w, w.offset + w.width);
        return (
          <g key={i}>
            <line
              x1={px(p1[0])}
              y1={px(p1[1])}
              x2={px(p2[0])}
              y2={px(p2[1])}
              stroke="#fff"
              strokeWidth={WALL * S + 2}
            />
            <line
              x1={px(p1[0])}
              y1={px(p1[1])}
              x2={px(p2[0])}
              y2={px(p2[1])}
              stroke="#3b82c4"
              strokeWidth={5}
            />
          </g>
        );
      })}

      {/* doors: gap, leaf and swing */}
      {allDoors.map((d, i) =>
        room.noDoor && i === 0 ? null : doorShape(d, "door" + i),
      )}

      {/* units */}
      {units.map((u, i) =>
        u.kind === "overlay" ? (
          <rect
            key={"o" + i}
            x={px(u.x)}
            y={px(u.y)}
            width={u.w * S}
            height={u.h * S}
            fill="#d57e5833"
            stroke="#d57e58"
            strokeDasharray="4 3"
            pointerEvents="none"
          />
        ) : null,
      )}
      {units.map((u, i) => {
        if (u.kind !== "floor") return null;
        const cx = px(u.x + u.w / 2);
        const cy = px(u.y + u.h / 2);
        const big = u.w * S > 74 && u.h * S > 34;
        const isBad = bad?.has(i);
        return (
          <g
            key={"f" + i}
            onPointerDown={onUnitDown ? (e) => onUnitDown(i, e) : undefined}
            style={onUnitDown ? { cursor: "grab" } : undefined}
          >
            <rect
              x={px(u.x)}
              y={px(u.y)}
              width={u.w * S}
              height={u.h * S}
              fill={PALETTE[(u.n - 1) % PALETTE.length]}
              stroke={
                isBad ? "#fd0105" : selected === i ? "#194994" : "#122a45"
              }
              strokeWidth={isBad || selected === i ? 3 : 1.5}
              rx={2}
            />
            {label && (
              <>
                <circle
                  cx={big ? px(u.x) + 12 : cx}
                  cy={big ? px(u.y) + 12 : cy}
                  r={9}
                  fill="#194994"
                  pointerEvents="none"
                />
                <text
                  x={big ? px(u.x) + 12 : cx}
                  y={(big ? px(u.y) + 12 : cy) + 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill="#fff"
                  pointerEvents="none"
                >
                  {u.n}
                </text>
                {big && (
                  <text
                    x={cx + 6}
                    y={cy + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fill="#122a45"
                    pointerEvents="none"
                  >
                    {u.name} {u.size === "L-run" ? "" : u.size}
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}

      {/* grips to drag the door and windows */}
      {onOpening && (
        <>
          {room.windows.map((w, i) => grip(i, w))}
          {grip("door", room.door)}
          {(room.doors ?? []).map((d, i) => grip(`door${i}`, d))}
        </>
      )}

      {/* dimensions */}
      <text
        x={px(room.w / 2)}
        y={px(0) - 16}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill="#194994"
      >
        {room.w}&apos;
      </text>
      <text
        x={px(0) - 18}
        y={px(room.l / 2)}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill="#194994"
        transform={`rotate(-90 ${px(0) - 18} ${px(room.l / 2)})`}
      >
        {room.l}&apos;
      </text>
    </svg>
  );
}
