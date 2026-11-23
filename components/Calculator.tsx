"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaCalculator } from "react-icons/fa6";
import {
  areaFromSqft,
  areaToSqft,
  evalExpr,
  fmt,
  fromFeet,
  parseLength,
  toFeetInches,
  type AreaUnit,
  type LengthUnit,
} from "@/lib/calc";

type Tab = "calc" | "length" | "area" | "room";

const TABS: { id: Tab; label: string }[] = [
  { id: "calc", label: "Calculate" },
  { id: "length", label: "Length" },
  { id: "area", label: "Area" },
  { id: "room", label: "Room" },
];

const KEYS = [
  "7",
  "8",
  "9",
  "÷",
  "4",
  "5",
  "6",
  "×",
  "1",
  "2",
  "3",
  "-",
  "0",
  ".",
  "%",
  "+",
  "(",
  ")",
];

const POS_KEY = "itivas-calc-pos";
const WIDTH = 320;

/** Header calculator: sums, length and area conversions, and room area from two sides. The panel floats and can be dragged anywhere. */
export default function Calculator() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("calc");
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  const clamp = (x: number, y: number) => {
    const w = Math.min(WIDTH, window.innerWidth - 16);
    return {
      x: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - 56)),
    };
  };

  const toggle = () => {
    if (!open && !pos) {
      // first time: under the button, or where it was left last time
      let p: { x: number; y: number } | null = null;
      try {
        const saved = JSON.parse(
          window.localStorage.getItem(POS_KEY) ?? "null",
        );
        if (saved && typeof saved.x === "number" && typeof saved.y === "number")
          p = saved;
      } catch {
        /* no saved place */
      }
      const r = btn.current?.getBoundingClientRect();
      setPos(
        clamp(
          p?.x ?? (r ? r.right - WIDTH : 16),
          p?.y ?? (r ? r.bottom + 8 : 64),
        ),
      );
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const resize = () => setPos((p) => (p ? clamp(p.x, p.y) : p));
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const r = panel.current?.getBoundingClientRect();
    if (!r) return;
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current)
      setPos(clamp(e.clientX - drag.current.dx, e.clientY - drag.current.dy));
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    try {
      window.localStorage.setItem(POS_KEY, JSON.stringify(pos));
    } catch {
      /* place not remembered */
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={btn}
        className="btn btn-ghost !min-h-9 !px-3 text-sm"
        aria-label="Calculator"
        title="Calculator"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggle}
      >
        <FaCalculator aria-hidden="true" />
      </button>
      {/* drawn on the page itself, not inside the header, so it can sit anywhere; hidden (not removed) when closed so what was typed stays */}
      {pos &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label="Calculator"
            hidden={!open}
            style={{
              left: pos.x,
              top: pos.y,
              width: Math.min(WIDTH, window.innerWidth - 16),
            }}
            className="no-print fixed z-40 max-h-[85vh] overflow-y-auto rounded-2xl border border-[#e6e0d8] bg-white shadow-lg"
          >
            <div
              className="flex cursor-grab touch-none select-none items-center justify-between rounded-t-2xl bg-zebra px-3 py-2 active:cursor-grabbing"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <span className="text-sm font-semibold text-navy">
                ⠿ Calculator{" "}
                <span className="font-normal text-grey">(drag to move)</span>
              </span>
              <button
                className="rounded-full px-2 py-0.5 text-grey hover:bg-white"
                aria-label="Close calculator"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="p-3">
              <div className="mb-3 flex gap-1" role="tablist">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${tab === t.id ? "bg-navy text-white" : "text-grey hover:bg-zebra"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {tab === "calc" && <Basic />}
              {tab === "length" && <Length />}
              {tab === "area" && <Area />}
              {tab === "room" && <RoomArea />}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function Basic() {
  const [text, setText] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const live = evalExpr(text);
  const press = (k: string) => {
    setDone(null);
    setText((t) => t + k);
  };
  const equals = () => {
    if (live === null) return;
    setDone(fmt(live, 6));
    setText(String(Math.round(live * 1e9) / 1e9));
  };
  return (
    <div>
      <input
        className="field text-right text-lg"
        inputMode="decimal"
        aria-label="Sum"
        placeholder="e.g. 499000 + 18%"
        value={text}
        onChange={(e) => {
          setDone(null);
          setText(e.target.value);
        }}
        onKeyDown={(e) => e.key === "Enter" && equals()}
      />
      <div className="mt-1 h-6 text-right text-sm text-grey" aria-live="polite">
        {done ?? (live !== null && text ? `= ${fmt(live, 6)}` : "")}
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1.5">
        {KEYS.map((k) => (
          <button
            key={k}
            className="btn btn-ghost !min-h-10 !px-0"
            onClick={() => press(k)}
          >
            {k}
          </button>
        ))}
        <button
          className="btn btn-ghost !min-h-10 !px-0"
          onClick={() => setText((t) => t.slice(0, -1))}
          aria-label="Delete last"
        >
          ⌫
        </button>
        <button
          className="btn btn-ghost !min-h-10 !px-0"
          onClick={() => (setText(""), setDone(null))}
        >
          C
        </button>
        <button
          className="btn btn-primary !min-h-10 col-span-2 !px-0"
          onClick={equals}
        >
          =
        </button>
      </div>
      <p className="mt-2 text-xs text-grey">
        Percent works like a shop calculator: 499000 + 18% adds GST.
      </p>
    </div>
  );
}

const LENGTH_UNITS: { id: LengthUnit; label: string }[] = [
  { id: "ft", label: "feet" },
  { id: "in", label: "inches" },
  { id: "m", label: "metres" },
  { id: "cm", label: "cm" },
  { id: "mm", label: "mm" },
];

function Length() {
  const [text, setText] = useState("");
  const [unit, setUnit] = useState<LengthUnit>("ft");
  const ft = parseLength(text, unit);
  return (
    <div>
      <div className="flex gap-2">
        <input
          className="field"
          aria-label="Length"
          placeholder={`e.g. 12'6" or 3500`}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          className="field !w-28"
          aria-label="Unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value as LengthUnit)}
        >
          {LENGTH_UNITS.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-1 text-xs text-grey">
        Write plan style too: 12&apos;6&quot;, 12-6, 3.5m, 3500mm.
      </p>
      {ft !== null ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-grey">Feet</dt>
          <dd className="text-right font-medium">{fmt(ft)}</dd>
          <dt className="text-grey">Feet and inches</dt>
          <dd className="text-right font-medium">{toFeetInches(ft)}</dd>
          {LENGTH_UNITS.filter((u) => u.id !== "ft").map((u) => (
            <div key={u.id} className="contents">
              <dt className="text-grey">
                {u.label[0].toUpperCase() + u.label.slice(1)}
              </dt>
              <dd className="text-right font-medium">
                {fmt(fromFeet(ft, u.id), u.id === "mm" ? 0 : 2)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        text && (
          <p className="mt-3 text-sm text-no">That length could not be read.</p>
        )
      )}
    </div>
  );
}

const AREA_UNITS: { id: AreaUnit; label: string }[] = [
  { id: "sqft", label: "sq ft" },
  { id: "sqm", label: "sq m" },
  { id: "sqyd", label: "sq yd (gaj)" },
];

function Area() {
  const [text, setText] = useState("");
  const [unit, setUnit] = useState<AreaUnit>("sqft");
  const v = evalExpr(text);
  const sqft = v === null ? null : areaToSqft(v, unit);
  return (
    <div>
      <div className="flex gap-2">
        <input
          className="field"
          inputMode="decimal"
          aria-label="Area"
          placeholder="e.g. 12.5 x 14"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          className="field !w-32"
          aria-label="Unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value as AreaUnit)}
        >
          {AREA_UNITS.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      {sqft !== null ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {AREA_UNITS.map((u) => (
            <div key={u.id} className="contents">
              <dt className="text-grey">{u.label}</dt>
              <dd className="text-right font-medium">
                {fmt(areaFromSqft(sqft, u.id), 2)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        text && <p className="mt-3 text-sm text-no">That could not be read.</p>
      )}
    </div>
  );
}

function RoomArea() {
  const [w, setW] = useState("");
  const [l, setL] = useState("");
  const [rate, setRate] = useState("");
  const wf = parseLength(w);
  const lf = parseLength(l);
  const area = wf !== null && lf !== null ? wf * lf : null;
  const perSqft = evalExpr(rate);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1 block text-grey">Width</span>
          <input
            className="field"
            aria-label="Width"
            placeholder={`12'6"`}
            value={w}
            onChange={(e) => setW(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-grey">Length</span>
          <input
            className="field"
            aria-label="Length of room"
            placeholder="14"
            value={l}
            onChange={(e) => setL(e.target.value)}
          />
        </label>
      </div>
      <label className="mt-2 block text-sm">
        <span className="mb-1 block text-grey">
          Rate per sq ft (₹, optional)
        </span>
        <input
          className="field"
          inputMode="decimal"
          aria-label="Rate per sq ft"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
      </label>
      {area !== null && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-grey">Size</dt>
          <dd className="text-right font-medium">
            {toFeetInches(wf!)} × {toFeetInches(lf!)}
          </dd>
          <dt className="text-grey">Area</dt>
          <dd className="text-right font-medium">{fmt(area, 2)} sq ft</dd>
          <dt className="text-grey">Area</dt>
          <dd className="text-right font-medium">
            {fmt(areaFromSqft(area, "sqm"), 2)} sq m
          </dd>
          <dt className="text-grey">Perimeter</dt>
          <dd className="text-right font-medium">
            {fmt(2 * (wf! + lf!), 2)} ft
          </dd>
          {perSqft !== null && (
            <>
              <dt className="text-grey">Cost</dt>
              <dd className="text-right font-medium">
                ₹{fmt(area * perSqft, 0)}
              </dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}
