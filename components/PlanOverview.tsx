"use client";

import { useRef, useState } from "react";
import { alignColumns } from "@/lib/planRead";
import { legend } from "@/lib/placement";
import type { Room, RoomResult } from "@/lib/types";

type Box = NonNullable<Room["box"]>;

type Mode = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** Grab areas around the selected rectangle: a strip along each side and a dot on each corner. */
const HANDLES: { mode: Mode; label: string; cls: string; dot: string }[] = [
  {
    mode: "n",
    label: "top side",
    cls: "-top-2 left-3 right-3 h-4 cursor-ns-resize flex items-center justify-center",
    dot: "h-1.5 w-8 rounded-full bg-[#e11d48]",
  },
  {
    mode: "s",
    label: "bottom side",
    cls: "-bottom-2 left-3 right-3 h-4 cursor-ns-resize flex items-center justify-center",
    dot: "h-1.5 w-8 rounded-full bg-[#e11d48]",
  },
  {
    mode: "w",
    label: "left side",
    cls: "-left-2 top-3 bottom-3 w-4 cursor-ew-resize flex items-center justify-center",
    dot: "h-8 w-1.5 rounded-full bg-[#e11d48]",
  },
  {
    mode: "e",
    label: "right side",
    cls: "-right-2 top-3 bottom-3 w-4 cursor-ew-resize flex items-center justify-center",
    dot: "h-8 w-1.5 rounded-full bg-[#e11d48]",
  },
  {
    mode: "nw",
    label: "top left corner",
    cls: "-left-2.5 -top-2.5 h-5 w-5 cursor-nwse-resize",
    dot: "block h-full w-full rounded-full border-2 border-white bg-[#e11d48]",
  },
  {
    mode: "ne",
    label: "top right corner",
    cls: "-right-2.5 -top-2.5 h-5 w-5 cursor-nesw-resize",
    dot: "block h-full w-full rounded-full border-2 border-white bg-[#e11d48]",
  },
  {
    mode: "sw",
    label: "bottom left corner",
    cls: "-bottom-2.5 -left-2.5 h-5 w-5 cursor-nesw-resize",
    dot: "block h-full w-full rounded-full border-2 border-white bg-[#e11d48]",
  },
  {
    mode: "se",
    label: "bottom right corner",
    cls: "-bottom-2.5 -right-2.5 h-5 w-5 cursor-nwse-resize",
    dot: "block h-full w-full rounded-full border-2 border-white bg-[#e11d48]",
  },
];

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi);

/**
 * The client's whole plan with every room's units drawn in place.
 * Each room's layout is stretched into the rectangle the room occupies on the picture.
 * With onBox given, a person can nudge and resize each room's rectangle when the AI's position is off.
 */
export default function PlanOverview({
  plan,
  results,
  onBox,
  selectedId,
  onSelect,
  showUnits = true,
  zoomable = false,
  maxHeightMm,
  listOnNewPage = false,
}: {
  /** the tallest the plan may print, in mm (lib/pdfLayout.ts) */
  maxHeightMm?: number;
  /** start the unit list on a new page when printing */
  listOnNewPage?: boolean;
  zoomable?: boolean;
  showUnits?: boolean;
  selectedId?: string;
  onSelect?: (id: string) => void;
  plan: string;
  results: RoomResult[];
  onBox?: (changes: { id: string; box: Box }[]) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const canZoom = zoomable || !!onBox;
  const [aspect, setAspect] = useState(0); // natural width / height of the picture
  const [own, setOwn] = useState<string>("");
  const sel = selectedId || own;
  const setSel = (id: string) => (onSelect ? onSelect(id) : setOwn(id));
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    mode: Mode;
    px: number;
    py: number;
    box: Box;
    id: string;
  } | null>(null);
  const placed = results.filter((r) => r.room.box);
  const missing = results.filter((r) => !r.room.box);
  if (placed.length === 0) return null;
  const selected = placed.find((r) => r.room.id === sel) ?? placed[0];

  /** How far a room's rectangle is from the room's own proportions, 0 = same shape. */
  const shapeOff = (r: RoomResult) => {
    const b = r.room.box!;
    if (!aspect) return 0;
    const boxRatio = (b.w * aspect) / b.h;
    const roomRatio = r.room.w / r.room.l;
    return Math.abs(boxRatio / roomRatio - 1);
  };
  const off = placed.filter((r) => shapeOff(r) > 0.3);

  /** Grow each room's rectangle (never shrink it) until it has the room's own proportions, then line up same-width rooms. */
  const fixShapes = () => {
    if (!onBox || !aspect) return;
    const fixed = placed.map((r) => {
      const b = { ...r.room.box! };
      const want = r.room.w / r.room.l; // width / length of the real room
      if ((b.w * aspect) / b.h < want) b.w = (b.h * want) / aspect;
      else b.h = (b.w * aspect) / want;
      b.w = Math.min(b.w, 1 - b.x);
      b.h = Math.min(b.h, 1 - b.y);
      return { ...r.room, box: b };
    });
    onBox(alignColumns(fixed).map((rm) => ({ id: rm.id, box: rm.box! })));
  };

  /** Drag the selected rectangle to move it, or a side or corner handle to resize it. */
  const startDrag = (
    e: React.PointerEvent,
    id: string,
    box: Box,
    mode: Mode,
  ) => {
    if (!onBox) return;
    e.stopPropagation();
    e.preventDefault();
    setSel(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, px: e.clientX, py: e.clientY, box, id };
  };
  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    const f = frame.current;
    if (!d || !f || !onBox) return;
    const r = f.getBoundingClientRect();
    const dx = (e.clientX - d.px) / r.width;
    const dy = (e.clientY - d.py) / r.height;
    let n = { ...d.box };
    if (d.mode === "move") {
      n.x = clamp(d.box.x + dx, 0, 1 - n.w);
      n.y = clamp(d.box.y + dy, 0, 1 - n.h);
    } else {
      // resize from the side or corner that was grabbed; the opposite edges stay where they are
      const MIN = 0.03;
      let left = d.box.x;
      let top = d.box.y;
      let right = d.box.x + d.box.w;
      let bottom = d.box.y + d.box.h;
      if (d.mode.includes("w")) left = clamp(left + dx, 0, right - MIN);
      if (d.mode.includes("e")) right = clamp(right + dx, left + MIN, 1);
      if (d.mode.includes("n")) top = clamp(top + dy, 0, bottom - MIN);
      if (d.mode.includes("s")) bottom = clamp(bottom + dy, top + MIN, 1);
      n = { x: left, y: top, w: right - left, h: bottom - top };
    }
    onBox([{ id: d.id, box: n }]);
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div>
      {canZoom && (
        <div
          className="no-print mx-auto mb-2 flex max-w-[640px] items-center justify-end gap-1.5"
          role="group"
          aria-label="Zoom the plan"
        >
          <button
            className="btn btn-ghost !min-h-9 !min-w-9 !px-0 text-lg"
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
          >
            −
          </button>
          <span className="w-12 text-center text-xs text-grey">
            {Math.round(zoom * 100)}%
          </span>
          <button
            className="btn btn-ghost !min-h-9 !min-w-9 !px-0 text-lg"
            aria-label="Zoom in"
            disabled={zoom >= 4}
            onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
          >
            +
          </button>
          <button
            className="btn btn-ghost !min-h-9 !px-3 text-sm"
            disabled={zoom === 1}
            onClick={() => setZoom(1)}
          >
            Fit
          </button>
        </div>
      )}
      <div
        className={showUnits ? "print:flex print:items-start print:gap-4" : ""}
      >
        <div
          className="plan-scroll mx-auto max-w-[640px] overflow-auto rounded-lg"
          style={zoom > 1 ? { maxHeight: "75vh" } : undefined}
        >
          <div
            ref={frame}
            style={
              {
                "--asp": aspect || 0.66,
                ...(maxHeightMm ? { "--ph": `${maxHeightMm}mm` } : {}),
                ...(zoom > 1
                  ? { width: `${zoom * 100}%`, maxWidth: "none" }
                  : {}),
              } as React.CSSProperties
            }
            data-fit="overview"
            className="plan-frame avoid-break relative mx-auto  w-full max-w-[640px] select-none overflow-hidden rounded-lg border border-[#e6e0d8] bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={plan}
              alt={
                showUnits ? "Floor plan with units" : "Floor plan with rooms"
              }
              className="block h-auto w-full"
              onLoad={(e) =>
                setAspect(
                  e.currentTarget.naturalWidth / e.currentTarget.naturalHeight,
                )
              }
            />
            {placed.map((r, ri) => {
              const b = r.room.box!;
              const isSel = onBox && r.room.id === selected.room.id;
              return (
                <div
                  key={r.room.id}
                  className="absolute"
                  style={{
                    left: `${b.x * 100}%`,
                    top: `${b.y * 100}%`,
                    width: `${b.w * 100}%`,
                    height: `${b.h * 100}%`,
                  }}
                >
                  <div
                    className={`absolute inset-0 border ${isSel ? "z-20 cursor-move border-2 border-solid border-[#e11d48] bg-[#e11d48]/5" : `border-dashed border-brand/60 ${onBox ? "z-20 cursor-pointer" : ""}`}`}
                    style={{ touchAction: "none" }}
                    onPointerDown={
                      onBox
                        ? (e) =>
                            isSel
                              ? startDrag(e, r.room.id, b, "move")
                              : (e.stopPropagation(), setSel(r.room.id))
                        : undefined
                    }
                    onPointerMove={onBox ? moveDrag : undefined}
                    onPointerUp={onBox ? endDrag : undefined}
                  />
                  {isSel &&
                    HANDLES.map((h) => (
                      <div
                        key={h.mode}
                        className={`absolute z-30 ${h.cls}`}
                        style={{ touchAction: "none" }}
                        aria-label={`Drag to resize: ${h.label}`}
                        onPointerDown={(e) =>
                          startDrag(e, r.room.id, b, h.mode)
                        }
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                      >
                        <span className={h.dot} />
                      </div>
                    ))}
                  <span className="absolute left-0.5 top-0.5 z-10 rounded bg-brand px-1 text-[9px] font-bold leading-4 text-white">
                    {showUnits ? ri + 1 : `${ri + 1}. ${r.room.name}`}
                  </span>
                  {(showUnits ? r.units : []).map((u, ui) => (
                    <div
                      key={`${u.kind}-${ui}`}
                      className={`absolute flex items-center justify-center overflow-hidden text-[8px] font-bold leading-none text-white ${u.kind === "overlay" ? "border border-dashed border-copper bg-copper/25" : "bg-brand/75"}`}
                      style={{
                        left: `${(u.x / r.room.w) * 100}%`,
                        top: `${(u.y / r.room.l) * 100}%`,
                        width: `${(u.w / r.room.w) * 100}%`,
                        height: `${(u.h / r.room.l) * 100}%`,
                      }}
                      title={`${u.name} ${u.size}`}
                    >
                      {u.kind === "overlay" ? (
                        <span className="text-copper">{u.n}</span>
                      ) : (
                        u.n
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {off.length > 0 && (
        <p className="no-print mx-auto mt-2 max-w-[640px] rounded-lg bg-[#fff4e5] p-2 text-sm">
          Check the position of: {off.map((r) => r.room.name).join(", ")}. Its
          rectangle on the plan has a different shape from the room&apos;s size.
        </p>
      )}

      {onBox && (
        <div className="no-print mx-auto mt-3 max-w-[640px] rounded-xl border border-[#e6e0d8] bg-white p-3">
          <p className="text-xs text-grey">
            Tap a room on the plan to select it, then drag the red rectangle to
            move it, and drag any side or corner to resize it. Each room card on
            the left also has its own position buttons.
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-grey">
              Quick fixes for all rooms
            </summary>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                className="btn btn-ghost !min-h-9 text-sm"
                onClick={fixShapes}
              >
                Make rooms match their size
              </button>
              <button
                className="btn btn-ghost !min-h-9 text-sm"
                onClick={() =>
                  onBox(
                    alignColumns(placed.map((r) => r.room)).map((rm) => ({
                      id: rm.id,
                      box: rm.box!,
                    })),
                  )
                }
              >
                Line up rooms of the same width
              </button>
            </div>
          </details>
        </div>
      )}

      <p className="mt-2 text-center text-[11px] text-grey">
        {showUnits
          ? "Unit positions are indicative. Numbers match the list below and the room pages."
          : "Each dashed box is a room. Match its edges to the room's walls on the drawing. The units are placed in the next step."}
        {missing.length > 0 &&
          ` Not shown on this view (no position on the plan): ${missing.map((m) => m.room.name).join(", ")}.`}
      </p>

      {showUnits && <UnitList results={results} newPage={listOnNewPage} />}
    </div>
  );
}

/** Position buttons for one room, shown on that room's own card. */
export function BoxControls({
  box,
  onChange,
  onFocus,
}: {
  box: Box;
  onChange: (b: Box) => void;
  onFocus?: () => void;
}) {
  const go = (patch: Partial<Box>) => {
    const n = { ...box, ...patch };
    n.w = clamp(n.w, 0.03, 1);
    n.h = clamp(n.h, 0.03, 1);
    n.x = clamp(n.x, 0, 1 - n.w);
    n.y = clamp(n.y, 0, 1 - n.h);
    onChange(n);
  };
  const btn = (t: string, l: string, d: Partial<Box>) => (
    <button
      key={l}
      className="btn btn-ghost !min-h-9 !px-3 text-sm"
      aria-label={l}
      onClick={() => {
        onFocus?.();
        go(
          Object.fromEntries(
            Object.entries(d).map(([k, v]) => [
              k,
              box[k as keyof Box] + (v as number),
            ]),
          ),
        );
      }}
    >
      {t}
    </button>
  );
  return (
    <div
      className="no-print mt-3 rounded-xl border border-[#e6e0d8] bg-[#faf8f5] p-3"
      onFocus={onFocus}
    >
      <div className="mb-2 text-sm font-semibold text-navy">
        Position on the plan
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-grey">Move</span>
        {btn("←", "Move left", { x: -0.01 })}
        {btn("↑", "Move up", { y: -0.01 })}
        {btn("↓", "Move down", { y: 0.01 })}
        {btn("→", "Move right", { x: 0.01 })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-grey">Size</span>
        {btn("Wider", "Wider", { w: 0.01 })}
        {btn("Narrower", "Narrower", { w: -0.01 })}
        {btn("Taller", "Taller", { h: 0.01 })}
        {btn("Shorter", "Shorter", { h: -0.01 })}
      </div>
    </div>
  );
}

/** Every number on the plan with its unit and size, grouped by room. */
function UnitList({
  results,
  newPage,
}: {
  results: RoomResult[];
  newPage?: boolean;
}) {
  const groups = results
    .map((r) => ({
      room: r.room.name,
      rows: legend(r).map((l) => ({
        ...l,
        name: l.name.replace(/\s*\(without profile shutters\)/, ""),
      })),
    }))
    .filter((g) => g.rows.length > 0);
  if (groups.length === 0) return null;
  return (
    <div
      className="mx-auto mt-3 max-w-[640px] print:max-w-none"
      data-fit="list"
      data-new-page={newPage ? "1" : "0"}
      style={newPage ? { breakBefore: "page" } : undefined}
    >
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-brand">
        Units by room
      </h3>
      <div className="columns-2 gap-x-6 text-[11px] print:text-[8.5px] print:leading-[1.25]">
        {groups.map((g) => (
          <div
            key={g.room}
            className="avoid-break mb-2 break-inside-avoid print:mb-1.5"
          >
            <div className="border-b border-[#e6e0d8] pb-0.5 font-semibold text-ink">
              {g.room}
            </div>
            {g.rows.map((l) => (
              <div key={l.n} className="flex gap-1.5">
                <span className="w-5 shrink-0 text-right font-bold text-brand">
                  {l.n}
                </span>
                <span className="min-w-0 flex-1">{l.name}</span>
                <span className="shrink-0 whitespace-nowrap text-grey">
                  {l.size}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
