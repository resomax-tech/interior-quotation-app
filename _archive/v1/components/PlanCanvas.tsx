"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuMaximize, LuMinus, LuPlus } from "react-icons/lu";
import type { PlanImage } from "@/lib/quoteStore";

export interface PlanPoint {
  x: number;
  y: number;
}

export interface PlanRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What an overlay needs to draw and to turn mouse positions into plan pixels. */
export interface OverlayContext {
  /** Screen pixels per plan pixel (current zoom). */
  scale: number;
  toPlan: (clientX: number, clientY: number) => PlanPoint;
}

interface View {
  scale: number;
  x: number;
  y: number;
}

interface Props {
  plan: PlanImage;
  /** "pan": drag moves the plan. "draw": drag draws a rectangle. "pick": like pan, but with a crosshair for clicking a spot. */
  mode?: "pan" | "draw" | "pick";
  /** SVG content drawn on top of the plan, in plan-pixel coordinates. */
  renderOverlay?: (ctx: OverlayContext) => React.ReactNode;
  onDraw?: (rect: PlanRect) => void;
  /** A click on empty plan (no dragging). */
  onBackgroundClick?: (point: PlanPoint) => void;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 12;
const MIN_DRAW = 24;
const clamp = (n: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, n));

/**
 * Shows the floor plan and lets the user pan (drag) and zoom (wheel, buttons or pinch).
 * Render with `key={plan.src}` so a new plan starts fitted to the screen.
 */
export default function PlanCanvas({
  plan,
  mode = "pan",
  renderOverlay,
  onDraw,
  onBackgroundClick,
}: Props) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const fitted = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDist = useRef<number | null>(null);
  const drawStart = useRef<PlanPoint | null>(null);
  const moved = useRef(0);
  const viewRef = useRef<View>({ scale: 1, x: 0, y: 0 });
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [grabbing, setGrabbing] = useState(false);
  const [draft, setDraft] = useState<PlanRect | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const userMoved = useRef(false);

  const fitView = useCallback(
    (el: HTMLElement): View => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const scale = Math.min(cw / plan.width, ch / plan.height) * 0.95;
      return { scale, x: (cw - plan.width * scale) / 2, y: (ch - plan.height * scale) / 2 };
    },
    [plan.width, plan.height],
  );

  // Until the user zooms or pans, keep the whole plan fitted when the canvas changes size.
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!userMoved.current && el.clientWidth > 0) {
        const v = fitView(el);
        viewRef.current = v;
        setView(v);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitView]);

  const setBox = useCallback(
    (el: HTMLDivElement | null) => {
      boxRef.current = el;
      if (el && !fitted.current) {
        fitted.current = true;
        const v = fitView(el);
        viewRef.current = v;
        setView(v);
      }
    },
    [fitView],
  );

  // Created once and only called from event handlers, never during render.
  const [{ toPlan }] = useState(() => ({
    toPlan: (clientX: number, clientY: number): PlanPoint => {
      const el = boxRef.current;
      const v = viewRef.current;
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      return { x: (clientX - r.left - v.x) / v.scale, y: (clientY - r.top - v.y) / v.scale };
    },
  }));

  /** Zoom by `factor`, keeping the point (cx, cy) in the box fixed. */
  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    userMoved.current = true;
    setView((v) => {
      const scale = clamp(v.scale * factor);
      const k = scale / v.scale;
      return { scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });
  }, []);

  // The wheel listener must be non-passive so the page does not scroll while zooming.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const clampPoint = useCallback(
    (p: PlanPoint): PlanPoint => ({
      x: Math.min(plan.width, Math.max(0, p.x)),
      y: Math.min(plan.height, Math.max(0, p.y)),
    }),
    [plan.width, plan.height],
  );

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = 0;

    if (mode === "draw" && pointers.current.size === 1) {
      drawStart.current = clampPoint(toPlan(e.clientX, e.clientY));
      return;
    }

    setGrabbing(true);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);

    if (drawStart.current) {
      const a = drawStart.current;
      const b = clampPoint(toPlan(e.clientX, e.clientY));
      setDraft({
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        w: Math.abs(a.x - b.x),
        h: Math.abs(a.y - b.y),
      });
      return;
    }

    if (pointers.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      userMoved.current = true;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (pointers.current.size === 2 && pinchDist.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const r = e.currentTarget.getBoundingClientRect();
      zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, dist / pinchDist.current);
      pinchDist.current = dist;
    }
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    // A pointer we never tracked started on something drawn over the plan (a room, a door
    // handle), which handles its own click: do not treat its release as a click on the plan.
    const tracked = pointers.current.delete(e.pointerId);
    if (!tracked) return;

    if (drawStart.current) {
      const finished = draft;
      drawStart.current = null;
      setDraft(null);
      if (finished && finished.w >= MIN_DRAW && finished.h >= MIN_DRAW) onDraw?.(finished);
      return;
    }

    if (pointers.current.size === 0 && moved.current < 4 && e.type === "pointerup") {
      onBackgroundClick?.(toPlan(e.clientX, e.clientY));
    }
    if (pointers.current.size < 2) pinchDist.current = null;
    if (pointers.current.size === 0) setGrabbing(false);
  }

  function zoomButton(factor: number) {
    const el = boxRef.current;
    if (el) zoomAt(el.clientWidth / 2, el.clientHeight / 2, factor);
  }

  function fit() {
    if (!boxRef.current) return;
    userMoved.current = false;
    setView(fitView(boxRef.current));
  }

  const cursor = mode !== "pan" ? "cursor-crosshair" : grabbing ? "cursor-grabbing" : "cursor-grab";

  return (
    <div
      ref={setBox}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      className={`relative h-[68vh] min-h-[360px] w-full touch-none select-none overflow-hidden rounded-2xl border border-primary/15 bg-copperfield-100/60 ${cursor}`}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: plan.width,
          height: plan.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          transformOrigin: "0 0",
        }}
      >
        {/* Plain img on purpose: this image is zoomed and panned by us, not optimised by Next. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={plan.src}
          alt={`Floor plan: ${plan.name}`}
          width={plan.width}
          height={plan.height}
          draggable={false}
          className="pointer-events-none block max-w-none bg-white shadow-xl"
        />

        {(renderOverlay || draft) && (
          <svg
            width={plan.width}
            height={plan.height}
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
          >
            {renderOverlay?.({ scale: view.scale, toPlan })}
            {draft && (
              <rect
                x={draft.x}
                y={draft.y}
                width={draft.w}
                height={draft.h}
                fill="#d57e58"
                fillOpacity={0.15}
                stroke="#d57e58"
                strokeWidth={2}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
        )}
      </div>

      <div
        className="absolute bottom-4 right-4 flex items-center gap-1 rounded-lg border border-primary/15 bg-white/95 p-1 shadow-lg"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomButton(1 / 1.25)}
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center rounded-md text-primary hover:bg-copperfield-50"
        >
          <LuMinus />
        </button>
        <span className="w-12 text-center text-xs tabular-nums text-primary/70">
          {Math.round(view.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomButton(1.25)}
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center rounded-md text-primary hover:bg-copperfield-50"
        >
          <LuPlus />
        </button>
        <button
          type="button"
          onClick={fit}
          aria-label="Fit plan to screen"
          className="ml-1 flex h-9 items-center gap-1.5 rounded-md px-2 text-xs uppercase tracking-[0.1em] text-primary hover:bg-copperfield-50"
        >
          <LuMaximize /> Fit
        </button>
      </div>

      <p className="pointer-events-none absolute bottom-4 left-4 hidden rounded-md bg-white/90 px-3 py-1.5 text-xs font-light text-primary/70 sm:block">
        {mode === "draw" ? "Drag over a room to mark it" : "Scroll to zoom · drag to move"}
      </p>
    </div>
  );
}
