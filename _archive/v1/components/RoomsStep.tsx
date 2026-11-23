"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeft,
  LuCheck,
  LuDoorOpen,
  LuMousePointer2,
  LuRuler,
  LuScanSearch,
  LuSquareDashedMousePointer,
  LuSquareSplitHorizontal,
} from "react-icons/lu";
import ButtonLink from "@/components/ButtonLink";
import PlanCanvas, { type PlanPoint, type PlanRect } from "@/components/PlanCanvas";
import QuoteStepper from "@/components/QuoteStepper";
import RoomPanel, { defaultName } from "@/components/RoomPanel";
import RoomsOverlay from "@/components/RoomsOverlay";
import { ROOM_TYPES } from "@/lib/catalog";
import { clampAt, nearestRoomWall } from "@/lib/openings";
import type { Opening } from "@/lib/placement";
import { loadPlanGray } from "@/lib/planPixels";
import { quoteActions, useHydrated, useQuote, type Room } from "@/lib/quoteStore";
import { findRoomRect } from "@/lib/roomFill";
import { formatFeet, parseFeet, sizeFromScale } from "@/lib/units";

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const clampFt = (n: number) => Math.min(60, Math.max(2, n));

export default function RoomsStep() {
  const hydrated = useHydrated();
  const quote = useQuote();
  const [mode, setMode] = useState<"pan" | "draw" | "door" | "window" | "scale" | "auto">("pan");
  const [scalePts, setScalePts] = useState<PlanPoint[]>([]);
  const [scaleFt, setScaleFt] = useState("");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);

  const selected = quote.rooms.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
      if (e.key === "Escape") {
        setSelectedId(null);
        setMode("pan");
        setScalePts([]);
      } else if (e.key === "Delete" && selectedId && !typing) {
        quoteActions.deleteRoom(selectedId);
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  if (!hydrated) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12">
        <p className="text-sm font-light text-primary/60">Loading your quote…</p>
      </section>
    );
  }

  const plan = quote.plan;

  if (!plan) {
    return (
      <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
        <QuoteStepper current={2} />
        <div className="mt-10 rounded-2xl border border-primary/15 bg-white p-8 text-center shadow-xl">
          <p className="text-lg font-light text-primary">Choose a floor plan first.</p>
          <div className="mt-6 flex justify-center">
            <ButtonLink href="/quote/plan">Go to floor plan</ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  /** A click on empty plan: with the Door or Window tool, put one on the nearest room wall. */
  function handlePick(point: PlanPoint) {
    if (mode === "scale") {
      // Two clicks mark the ends of one printed dimension; a third click starts again.
      setScalePts((pts) => (pts.length >= 2 ? [point] : [...pts, point]));
      return;
    }
    if (mode === "auto") {
      void outlineRoomAt(point);
      return;
    }
    if (mode !== "door" && mode !== "window") {
      setSelectedId(null);
      return;
    }
    const found = nearestRoomWall(quote.rooms, point, 40);
    if (!found) {
      setHint("Click on or near a wall of a marked room.");
      return;
    }
    const { room, hit } = found;
    const width = mode === "door" ? 3 : 4;
    const opening: Opening = {
      id: newId(),
      kind: mode,
      wall: hit.wall,
      at: clampAt(room, hit.wall, hit.at, width),
      width,
    };
    quoteActions.updateRoom(room.id, { openings: [...room.openings, opening] });
    setSelectedId(room.id);
    setHint(null);
    setMode("pan");
  }

  /** Click inside a room: find its walls on the picture and mark it. */
  async function outlineRoomAt(point: PlanPoint) {
    if (!plan || busy) return;
    setBusy(true);
    setHint(null);
    try {
      const { gray, factor } = await loadPlanGray(plan.src, plan.width);
      const rect = findRoomRect(gray, { x: point.x / factor, y: point.y / factor });
      if (!rect) {
        setHint("Could not find that room's walls. Click inside the room away from lines, or draw it by hand.");
        return;
      }
      handleDraw({ x: rect.x * factor, y: rect.y * factor, w: rect.w * factor, h: rect.h * factor }, 0);
    } catch {
      setHint("The plan picture could not be analysed. Draw the room by hand.");
    } finally {
      setBusy(false);
    }
  }

  /** The two clicked points are `ft` feet apart: that sets the scale for the whole plan. */
  function applyScale() {
    const ft = parseFeet(scaleFt);
    if (scalePts.length < 2 || ft === null) return;
    const px = Math.hypot(scalePts[0].x - scalePts[1].x, scalePts[0].y - scalePts[1].y);
    if (px < 10) return;
    quoteActions.setScale(px / ft);
    setScalePts([]);
    setScaleFt("");
    setMode("pan");
  }

  function handleDraw(rect: PlanRect, wallInset?: number) {
    const rooms = quote.rooms;
    const used = new Set(rooms.map((r) => r.type));
    const type = ROOM_TYPES.find((t) => !used.has(t.key))?.key ?? "living";

    // Guess the real size from rooms already measured; otherwise start from a typical size.
    const measured = rooms.filter((r) => r.sizeSet);
    const pxPerFt = measured.length
      ? measured.reduce((s, r) => s + (r.w / r.ftW + r.h / r.ftH) / 2, 0) / measured.length
      : null;
    const guess = (px: number, fallback: number) =>
      pxPerFt ? clampFt(Math.round((px / pxPerFt) * 2) / 2) : fallback;

    const scale = quote.scalePxPerFt;
    const room: Room = {
      id: newId(),
      type,
      name: defaultName(type, rooms),
      ...rect,
      ...(scale ? sizeFromScale(rect, scale) : { ftW: guess(rect.w, 12), ftH: guess(rect.h, 10) }),
      sizeSet: scale !== null,
      autoSize: scale !== null,
      openings: [],
      mainWall: null,
      blockedWalls: [],
      ...(wallInset !== undefined ? { wallInset } : {}),
    };
    quoteActions.addRoom(room);
    setSelectedId(room.id);
    setMode("pan");
  }

  /**
   * Pixels per foot used to resize a room box when its size is typed: the plan-wide scale if set,
   * else the room's own scale, else the average of the other measured rooms (null for the very first).
   */
  function resizeScaleFor(room: Room): number | null {
    if (quote.scalePxPerFt) return quote.scalePxPerFt;
    if (room.sizeSet) return (room.w / room.ftW + room.h / room.ftH) / 2;
    const measured = quote.rooms.filter((r) => r.id !== room.id && r.sizeSet);
    if (measured.length === 0) return null;
    return measured.reduce((sum, r) => sum + (r.w / r.ftW + r.h / r.ftH) / 2, 0) / measured.length;
  }

  const needSize = quote.rooms.filter((r) => !r.sizeSet).length;
  const drawnTypes = new Set(quote.rooms.map((r) => r.type));

  return (
    <section className="container mx-auto px-6 py-12 md:px-12 md:py-16">
      <QuoteStepper current={2} />

      <span className="mt-10 block text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
        Step 3
      </span>
      <h1 className="mt-5 font-display text-4xl leading-[0.95] tracking-wide text-primary md:text-5xl">
        Mark the
        <span className="text-accent"> rooms.</span>
      </h1>
      <p className="mt-6 max-w-xl text-sm font-light leading-relaxed text-primary/90 md:text-base">
        Fastest: use Set scale once (click the two ends of one printed dimension), then Click a room
        inside each room. Choose each room&apos;s type and add doors and windows. You can always draw a
        room by hand or type its real size.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_340px]">
        <div className="md:sticky md:top-4 md:self-start">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("pan")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "pan" ? "border-primary bg-primary text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              <LuMousePointer2 /> Select &amp; move
            </button>
            <button
              type="button"
              onClick={() => setMode("draw")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "draw" ? "border-accent bg-accent text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              <LuSquareDashedMousePointer /> Draw room
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "door" ? "pan" : "door")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "door" ? "border-accent bg-accent text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              <LuDoorOpen /> Door
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "window" ? "pan" : "window")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "window" ? "border-accent bg-accent text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              <LuSquareSplitHorizontal /> Window
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "auto" ? "pan" : "auto")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "auto" ? "border-accent bg-accent text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              <LuScanSearch /> {busy ? "Finding…" : "Click a room"}
            </button>
            <button
              type="button"
              onClick={() => {
                setScalePts([]);
                setMode(mode === "scale" ? "pan" : "scale");
              }}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs uppercase tracking-[0.1em] ${
                mode === "scale" ? "border-accent bg-accent text-white" : "border-primary/25 text-primary hover:border-accent"
              }`}
            >
              {quote.scalePxPerFt ? <LuCheck className="text-emerald-600" /> : <LuRuler />} {quote.scalePxPerFt ? "Scale set" : "Set scale"}
            </button>
          </div>

          <p className="mb-3 text-xs font-light text-primary/70">
            {(hint && mode !== "pan" && hint) ||
              (mode === "draw"
                ? "Drag over a room on the plan"
                : mode === "auto"
                  ? "Click inside a room. Its walls are found for you."
                  : mode === "door" || mode === "window"
                    ? `Click the wall where the ${mode} is`
                    : mode === "scale"
                      ? scalePts.length === 0
                        ? "Click one end of a printed dimension on the plan (e.g. the overall width)."
                        : scalePts.length === 1
                          ? "Now click the other end of that dimension."
                          : "Type the real distance between the two points, then Apply."
                      : "Click a room to edit · drag a door or window to move it")}
          </p>

          {mode === "scale" && scalePts.length === 2 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-accent/40 bg-copperfield-50 p-3">
              <label className="text-xs text-primary">
                Real distance
                <input
                  autoFocus
                  value={scaleFt}
                  onChange={(e) => setScaleFt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applyScale();
                  }}
                  placeholder={`e.g. 36 or 36'0"`}
                  className="ml-2 w-32 rounded-md border border-primary/25 bg-white px-2 py-1 text-sm"
                />
              </label>
              <span className="text-xs text-primary/60">ft</span>
              <button
                type="button"
                onClick={applyScale}
                disabled={parseFeet(scaleFt) === null}
                className="rounded-md bg-primary px-3 py-1.5 text-xs uppercase tracking-[0.1em] text-white disabled:opacity-40"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setScalePts([])}
                className="text-xs uppercase tracking-[0.1em] text-primary/60 hover:text-accent"
              >
                Redo
              </button>
            </div>
          )}

          {quote.scalePxPerFt ? (
            <p className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <LuCheck className="shrink-0" />
              <span>
                <strong className="font-medium">Scale is set</strong> for this plan (1 ft = {quote.scalePxPerFt.toFixed(1)} px).
                New rooms get their real size automatically, and typing a size resizes the box.
              </span>
              <button
                type="button"
                onClick={() => quoteActions.setScale(null)}
                className="uppercase tracking-[0.1em] text-emerald-900/70 underline hover:text-accent"
              >
                Reset
              </button>
            </p>
          ) : (
            <p className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <LuRuler className="shrink-0" />
              <span>
                <strong className="font-medium">Scale is not set.</strong> Click &quot;Set scale&quot;, then click
                the two ends of one printed dimension on the plan (for example 12&apos;0&quot; inside a room).
              </span>
              <button
                type="button"
                onClick={() => {
                  setScalePts([]);
                  setMode("scale");
                }}
                className="uppercase tracking-[0.1em] text-amber-900 underline hover:text-accent"
              >
                Set scale now
              </button>
            </p>
          )}

          <PlanCanvas
            key={plan.src}
            plan={plan}
            mode={mode === "draw" ? "draw" : mode === "pan" ? "pan" : "pick"}
            onDraw={(rect) => handleDraw(rect)}
            onBackgroundClick={handlePick}
            renderOverlay={(ctx) => (
              <>
              <RoomsOverlay
                rooms={quote.rooms}
                selectedId={selected?.id ?? null}
                showGrid={showGrid}
                ctx={ctx}
                planSize={{ w: plan.width, h: plan.height }}
                onSelect={(id) => {
                  setSelectedId(id);
                  setMode("pan");
                }}
                liveScale={(room) => resizeScaleFor(room)}
                onChange={(id, rect) => {
                  const room = quote.rooms.find((r) => r.id === id);
                  if (!room) return;
                  // Resizing the box changes the real size at the same scale; moving it does not.
                  const resized = Math.abs(rect.w - room.w) > 0.5 || Math.abs(rect.h - room.h) > 0.5;
                  const scale = resized ? resizeScaleFor(room) : null;
                  if (!scale) {
                    quoteActions.updateRoom(id, rect);
                    return;
                  }
                  quoteActions.updateRoom(id, {
                    ...rect,
                    ...sizeFromScale(rect, scale),
                    sizeSet: room.sizeSet || quote.scalePxPerFt !== null,
                  });
                }}
                interactive={mode === "pan"}
                onOpeningMove={(roomId, openingId, wall, at) => {
                  const room = quote.rooms.find((r) => r.id === roomId);
                  if (!room) return;
                  quoteActions.updateRoom(roomId, {
                    openings: room.openings.map((o) => (o.id === openingId ? { ...o, wall, at } : o)),
                  });
                }}
              />
              {mode === "scale" && scalePts.length > 0 && (
                <g style={{ pointerEvents: "none" }}>
                  {scalePts.length === 2 && (
                    <line
                      x1={scalePts[0].x}
                      y1={scalePts[0].y}
                      x2={scalePts[1].x}
                      y2={scalePts[1].y}
                      stroke="#c05136"
                      strokeWidth={2}
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {scalePts.map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r={5 / ctx.scale} fill="#c05136" stroke="#fff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                  ))}
                </g>
              )}
              </>
            )}
          />
        </div>

        {/* The plan stays in view while you scroll this column; the selected room is first. */}
        <aside className="space-y-6">
          {selected && (
            <div className="rounded-2xl border border-primary/15 bg-white p-5 shadow-xl">
              <h2 className="mb-4 text-sm font-medium uppercase tracking-[0.15em] text-primary">
                Selected room
              </h2>
              <RoomPanel
                key={selected.id}
                room={selected}
                others={quote.rooms.filter((r) => r.id !== selected.id)}
                showGrid={showGrid}
                onShowGrid={setShowGrid}
                resizeScale={resizeScaleFor(selected)}
                planSize={{ w: plan.width, h: plan.height }}
                onChange={(patch) => quoteActions.updateRoom(selected.id, patch)}
                onDelete={() => {
                  quoteActions.deleteRoom(selected.id);
                  setSelectedId(null);
                }}
              />
            </div>
          )}

          <div className="rounded-2xl border border-primary/15 bg-white p-5 shadow-xl">
            <h2 className="text-sm font-medium uppercase tracking-[0.15em] text-primary">
              Rooms · {quote.rooms.length}
            </h2>

            {quote.rooms.length === 0 ? (
              <p className="mt-3 text-sm font-light text-primary/60">
                No rooms yet. Click &quot;Draw room&quot; and drag over a room on the plan.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {quote.rooms.map((r) => {
                  const color = ROOM_TYPES.find((t) => t.key === r.type)?.color;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(r.id)}
                        className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm ${
                          r.id === selected?.id ? "border-primary bg-copperfield-50" : "border-primary/15 hover:border-accent"
                        }`}
                      >
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: color }} />
                        <span className="min-w-0 flex-1 truncate text-primary">{r.name}</span>
                        <span className={`shrink-0 text-xs ${r.sizeSet ? "text-primary/60" : "text-accent"}`}>
                          {r.sizeSet ? `${formatFeet(r.ftW)} × ${formatFeet(r.ftH)}` : "size needed"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 border-t border-primary/10 pt-4">
              <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-primary/50">Room types marked</p>
              <div className="flex flex-wrap gap-2">
                {ROOM_TYPES.map((t) => (
                  <span
                    key={t.key}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${
                      drawnTypes.has(t.key) ? "border-primary/30 text-primary" : "border-primary/10 text-primary/35"
                    }`}
                  >
                    {drawnTypes.has(t.key) && <LuCheck size={12} className="text-emerald-600" />}
                    {t.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-primary/15 pt-6">
        <Link
          href="/quote/plan"
          className="flex items-center gap-2 text-sm uppercase tracking-wide text-primary hover:text-accent"
        >
          <LuArrowLeft /> Floor plan
        </Link>
        <div className="flex items-center gap-4">
          {needSize > 0 && (
            <span className="text-xs font-light text-accent">
              {needSize} room{needSize > 1 ? "s" : ""} still need a real size
            </span>
          )}
          {quote.rooms.length > 0 ? (
            <ButtonLink href="/quote/place">Place units</ButtonLink>
          ) : (
            <span className="rounded-md border border-primary/15 px-5 py-3 text-sm uppercase text-primary/35">
              Mark a room to continue
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
