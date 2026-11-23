"use client";

import { useState } from "react";
import type { OverlayContext, PlanRect } from "@/components/PlanCanvas";
import OpeningsMarks from "@/components/OpeningsMarks";
import { ROOM_TYPES } from "@/lib/catalog";
import { clampAt, nearestWall } from "@/lib/openings";
import type { Opening, Wall } from "@/lib/placement";
import type { Room } from "@/lib/quoteStore";
import { formatFeet } from "@/lib/units";

type Handle = "move" | "nw" | "ne" | "sw" | "se" | "n" | "e" | "s" | "w";

const MIN_SIZE = 20;
const colorOf = (type: Room["type"]) => ROOM_TYPES.find((t) => t.key === type)?.color ?? "#576574";

function applyDrag(orig: PlanRect, kind: Handle, dx: number, dy: number, bounds: { w: number; h: number }): PlanRect {
  if (kind === "move") {
    return {
      ...orig,
      x: Math.min(bounds.w - orig.w, Math.max(0, orig.x + dx)),
      y: Math.min(bounds.h - orig.h, Math.max(0, orig.y + dy)),
    };
  }
  let left = orig.x;
  let top = orig.y;
  let right = orig.x + orig.w;
  let bottom = orig.y + orig.h;
  if (kind === "nw" || kind === "sw" || kind === "w") left = Math.min(right - MIN_SIZE, Math.max(0, left + dx));
  if (kind === "ne" || kind === "se" || kind === "e") right = Math.max(left + MIN_SIZE, Math.min(bounds.w, right + dx));
  if (kind === "nw" || kind === "ne" || kind === "n") top = Math.min(bottom - MIN_SIZE, Math.max(0, top + dy));
  if (kind === "sw" || kind === "se" || kind === "s") bottom = Math.max(top + MIN_SIZE, Math.min(bounds.h, bottom + dy));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

interface Props {
  rooms: Room[];
  selectedId: string | null;
  showGrid: boolean;
  ctx: OverlayContext;
  planSize: { w: number; h: number };
  onSelect: (id: string) => void;
  onChange: (id: string, rect: PlanRect) => void;
  /** False while placing doors or windows: rooms then ignore clicks so the plan gets them. */
  /** Pixels per foot used to show the size live while a box is being resized (null = size stays). */
  liveScale?: (room: Room) => number | null;
  interactive?: boolean;
  onOpeningMove?: (roomId: string, openingId: string, wall: Wall, at: number) => void;
}

/** Draws every marked room on the plan; lets the selected room be moved and resized. */
export default function RoomsOverlay({ rooms, selectedId, showGrid, ctx, planSize, onSelect, onChange, interactive = true, onOpeningMove, liveScale }: Props) {
  const [drag, setDrag] = useState<{ id: string; rect: PlanRect } | null>(null);
  const [openingDrag, setOpeningDrag] = useState<{ roomId: string; openingId: string; wall: Wall; at: number } | null>(null);
  const k = 1 / ctx.scale; // keeps text and handles the same size on screen at any zoom

  function startDrag(e: React.PointerEvent, room: Room, kind: Handle) {
    e.stopPropagation();
    e.preventDefault();
    onSelect(room.id);

    const start = ctx.toPlan(e.clientX, e.clientY);
    const orig: PlanRect = { x: room.x, y: room.y, w: room.w, h: room.h };
    const rectAt = (ev: PointerEvent) => {
      const p = ctx.toPlan(ev.clientX, ev.clientY);
      return applyDrag(orig, kind, p.x - start.x, p.y - start.y, planSize);
    };

    const move = (ev: PointerEvent) => setDrag({ id: room.id, rect: rectAt(ev) });
    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setDrag(null);
      if (ev.type === "pointerup") onChange(room.id, rectAt(ev));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  function startOpeningDrag(e: React.PointerEvent, room: Room, opening: Opening) {
    e.stopPropagation();
    e.preventDefault();
    onSelect(room.id);
    const rect: PlanRect = { x: room.x, y: room.y, w: room.w, h: room.h };
    const target = (ev: PointerEvent) => {
      const hit = nearestWall(room, rect, ctx.toPlan(ev.clientX, ev.clientY));
      return { wall: hit.wall, at: clampAt(room, hit.wall, hit.at, opening.width) };
    };
    const move = (ev: PointerEvent) => setOpeningDrag({ roomId: room.id, openingId: opening.id, ...target(ev) });
    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setOpeningDrag(null);
      if (ev.type === "pointerup") {
        const t = target(ev);
        onOpeningMove?.(room.id, opening.id, t.wall, t.at);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  const ordered = [...rooms].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId));

  return (
    <>
      {ordered.map((room) => {
        const r: PlanRect = drag?.id === room.id ? drag.rect : room;
        const selected = room.id === selectedId;
        const color = colorOf(room.type);
        const resizing = drag?.id === room.id && (Math.abs(r.w - room.w) > 0.5 || Math.abs(r.h - room.h) > 0.5);
        const live = resizing ? liveScale?.(room) ?? null : null;
        const snapFt = (px: number, scale: number) => Math.min(60, Math.max(2, Math.round((px / scale) * 4) / 4));
        const sizeText = live
          ? `${formatFeet(snapFt(r.w, live))} × ${formatFeet(snapFt(r.h, live))}`
          : room.sizeSet
            ? `${formatFeet(room.ftW)} × ${formatFeet(room.ftH)}`
            : "Enter real size";
        const sx = r.w / room.ftW;
        const sy = r.h / room.ftH;

        return (
          <g key={room.id}>
            <rect
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              fill={color}
              fillOpacity={selected ? 0.22 : 0.14}
              stroke={color}
              strokeWidth={selected ? 3 : 2}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: interactive ? "all" : "none", cursor: "move" }}
              onPointerDown={(e) => startDrag(e, room, "move")}
            />

            {selected && showGrid && room.sizeSet && (
              <g style={{ pointerEvents: "none" }} stroke={color} vectorEffect="non-scaling-stroke">
                {Array.from({ length: Math.floor(room.ftW) }, (_, i) => i + 1).map((i) => (
                  <line
                    key={`v${i}`}
                    x1={r.x + i * sx}
                    x2={r.x + i * sx}
                    y1={r.y}
                    y2={r.y + r.h}
                    strokeOpacity={i % 5 === 0 ? 0.7 : 0.3}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {Array.from({ length: Math.floor(room.ftH) }, (_, i) => i + 1).map((i) => (
                  <line
                    key={`h${i}`}
                    x1={r.x}
                    x2={r.x + r.w}
                    y1={r.y + i * sy}
                    y2={r.y + i * sy}
                    strokeOpacity={i % 5 === 0 ? 0.7 : 0.3}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            )}

            {selected && interactive &&
              (
                [
                  ["n", r.x, r.y - 6 * k, r.w, 12 * k, "ns-resize"],
                  ["s", r.x, r.y + r.h - 6 * k, r.w, 12 * k, "ns-resize"],
                  ["w", r.x - 6 * k, r.y, 12 * k, r.h, "ew-resize"],
                  ["e", r.x + r.w - 6 * k, r.y, 12 * k, r.h, "ew-resize"],
                ] as const
              ).map(([kind, ex, ey, ew, eh, cursor]) => (
                <rect
                  key={kind}
                  x={ex}
                  y={ey}
                  width={ew}
                  height={eh}
                  fill="transparent"
                  style={{ pointerEvents: "all", cursor }}
                  onPointerDown={(e) => startDrag(e, room, kind)}
                />
              ))}

            <OpeningsMarks
              room={
                openingDrag?.roomId === room.id
                  ? {
                      ...room,
                      openings: room.openings.map((o) =>
                        o.id === openingDrag.openingId ? { ...o, wall: openingDrag.wall, at: openingDrag.at } : o,
                      ),
                    }
                  : room
              }
              rect={r}
              k={k}
              onGrab={interactive && selected ? (ev, o) => startOpeningDrag(ev, room, o) : undefined}
            />

            <text
              x={r.x + 6 * k}
              y={r.y + 14 * k}
              fontSize={(selected ? 12 : 10) * k}
              fontWeight={600}
              opacity={selected ? 1 : 0.8}
              fill="#122a45"
              stroke="#ffffff"
              strokeWidth={3 * k}
              paintOrder="stroke"
              style={{ pointerEvents: "none" }}
            >
              {room.name}
            </text>
            {!(selected && room.sizeSet) && (
            <text
              x={r.x + 6 * k}
              y={r.y + 28 * k}
              fontSize={11 * k}
              fill={room.sizeSet ? "#122a45" : "#c05136"}
              stroke="#ffffff"
              strokeWidth={3 * k}
              paintOrder="stroke"
              style={{ pointerEvents: "none" }}
            >
              {sizeText}
            </text>
            )}

            {selected && room.sizeSet && (
              <g style={{ pointerEvents: "none" }} stroke="#122a45" strokeWidth={1.5} vectorEffect="non-scaling-stroke">
                {/* width ruler above the room */}
                <line x1={r.x} x2={r.x + r.w} y1={r.y - 14 * k} y2={r.y - 14 * k} vectorEffect="non-scaling-stroke" />
                <line x1={r.x} x2={r.x} y1={r.y - 19 * k} y2={r.y - 9 * k} vectorEffect="non-scaling-stroke" />
                <line x1={r.x + r.w} x2={r.x + r.w} y1={r.y - 19 * k} y2={r.y - 9 * k} vectorEffect="non-scaling-stroke" />
                <text
                  x={r.x + r.w / 2}
                  y={r.y - 20 * k}
                  fontSize={12 * k}
                  textAnchor="middle"
                  fill="#122a45"
                  stroke="#ffffff"
                  strokeWidth={3 * k}
                  paintOrder="stroke"
                >
                  {formatFeet(room.ftW)}
                </text>
                {/* length ruler left of the room */}
                <line x1={r.x - 14 * k} x2={r.x - 14 * k} y1={r.y} y2={r.y + r.h} vectorEffect="non-scaling-stroke" />
                <line x1={r.x - 19 * k} x2={r.x - 9 * k} y1={r.y} y2={r.y} vectorEffect="non-scaling-stroke" />
                <line x1={r.x - 19 * k} x2={r.x - 9 * k} y1={r.y + r.h} y2={r.y + r.h} vectorEffect="non-scaling-stroke" />
                <text
                  transform={`translate(${r.x - 20 * k} ${r.y + r.h / 2}) rotate(-90)`}
                  fontSize={12 * k}
                  textAnchor="middle"
                  fill="#122a45"
                  stroke="#ffffff"
                  strokeWidth={3 * k}
                  paintOrder="stroke"
                >
                  {formatFeet(room.ftH)}
                </text>
              </g>
            )}

            {selected && interactive &&
              (
                [
                  ["nw", r.x, r.y, "nwse-resize"],
                  ["ne", r.x + r.w, r.y, "nesw-resize"],
                  ["sw", r.x, r.y + r.h, "nesw-resize"],
                  ["se", r.x + r.w, r.y + r.h, "nwse-resize"],
                ] as const
              ).map(([kind, cx, cy, cursor]) => (
                <circle
                  key={kind}
                  cx={cx}
                  cy={cy}
                  r={7 * k}
                  fill="#ffffff"
                  stroke="#122a45"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  style={{ pointerEvents: "all", cursor }}
                  onPointerDown={(e) => startDrag(e, room, kind)}
                />
              ))}

            {selected && interactive &&
              (
                [
                  ["n", r.x + r.w / 2, r.y - 8 * k, 22, 7, "ns-resize"],
                  ["s", r.x + r.w / 2, r.y + r.h + 8 * k, 22, 7, "ns-resize"],
                  ["w", r.x - 8 * k, r.y + r.h / 2, 7, 22, "ew-resize"],
                  ["e", r.x + r.w + 8 * k, r.y + r.h / 2, 7, 22, "ew-resize"],
                ] as const
              ).map(([kind, cx, cy, bw, bh, cursor]) => (
                <rect
                  key={`bar-${kind}`}
                  x={cx - (bw * k) / 2}
                  y={cy - (bh * k) / 2}
                  width={bw * k}
                  height={bh * k}
                  rx={3 * k}
                  fill="#ffffff"
                  stroke="#122a45"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  style={{ pointerEvents: "all", cursor }}
                  onPointerDown={(e) => startDrag(e, room, kind)}
                />
              ))}
          </g>
        );
      })}
    </>
  );
}
