import { useSyncExternalStore } from "react";
import { PACKAGES, ROOM_TYPES, type RoomTypeKey, type TierKey } from "@/lib/catalog";
import { WALLS, type Opening, type Wall } from "@/lib/placement";
import { emptyClient, type ClientForm } from "@/lib/types";
import { sizeFromScale } from "@/lib/units";

/**
 * The quote being worked on. Kept in this browser only (localStorage),
 * so customer details never leave the device.
 */
/** The floor plan picture. `src` is a /samples/... path or an uploaded image as a data URL. */
export interface PlanImage {
  name: string;
  src: string;
  width: number;
  height: number;
}

/**
 * A room marked on the plan.
 * x, y, w, h are in plan-image pixels; ftW / ftH are the real size in feet
 * (ftW runs along x, ftH along y). Pixels ÷ feet gives the scale for that room.
 */
export interface Room {
  id: string;
  type: RoomTypeKey;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  ftW: number;
  ftH: number;
  /** false until the user has typed the real size. */
  sizeSet: boolean;
  /** Doors and windows on this room's walls. */
  openings: Opening[];
  /** The wall the bed, TV unit or kitchen counter should prefer (null = automatic). */
  mainWall: Wall | null;
  /** Walls the placement must keep free of units. */
  blockedWalls: Wall[];
  /** Feet kept clear between the box edge and the units (the printed wall thickness). Default 0.5. */
  wallInset?: number;
  /** True while the size follows the plan-wide scale (it stops once the size is typed). */
  autoSize?: boolean;
}

export interface QuoteState {
  client: ClientForm;
  packageKey: TierKey;
  /** Price in ₹ Lakhs when the user overrides the standard package price. */
  priceOverride: number | null;
  plan: PlanImage | null;
  /** Plan-wide scale in pixels per foot, set from one printed dimension (null = not set). */
  scalePxPerFt: number | null;
  rooms: Room[];
  savedAt: string | null;
}

const STORAGE_KEY = "itivas-quote-v1";

export const defaultQuote: QuoteState = {
  client: emptyClient,
  packageKey: "diamond",
  priceOverride: null,
  plan: null,
  scalePxPerFt: null,
  rooms: [],
  savedAt: null,
};

let state: QuoteState = defaultQuote;
let loaded = false;
const listeners = new Set<() => void>();

function isPlan(value: unknown): value is PlanImage {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.name === "string" &&
    typeof p.src === "string" &&
    typeof p.width === "number" &&
    typeof p.height === "number"
  );
}

function isOpening(value: unknown): value is Opening {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    (o.kind === "door" || o.kind === "window") &&
    WALLS.includes(o.wall as Wall) &&
    typeof o.at === "number" &&
    Number.isFinite(o.at) &&
    typeof o.width === "number" &&
    o.width > 0 &&
    (o.swing === undefined || o.swing === "in" || o.swing === "out") &&
    (o.hinge === undefined || o.hinge === "start" || o.hinge === "end")
  );
}

/** Reads a stored room; rooms saved before doors and windows existed get empty defaults. */
/** Feet kept clear of the box edge, never more than a quarter of the shorter side. */
export function insetOf(r: Pick<Room, "wallInset" | "ftW" | "ftH">): number {
  return Math.max(0, Math.min(r.wallInset ?? 0.5, Math.min(r.ftW, r.ftH) / 4));
}

function toRoom(value: unknown): Room | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const valid =
    typeof r.id === "string" &&
    typeof r.name === "string" &&
    ROOM_TYPES.some((t) => t.key === r.type) &&
    [r.x, r.y, r.w, r.h, r.ftW, r.ftH].every((n) => typeof n === "number" && Number.isFinite(n)) &&
    typeof r.sizeSet === "boolean";
  if (!valid) return null;
  return {
    ...(r as unknown as Room),
    openings: Array.isArray(r.openings) ? r.openings.filter(isOpening) : [],
    mainWall: WALLS.includes(r.mainWall as Wall) ? (r.mainWall as Wall) : null,
    blockedWalls: Array.isArray(r.blockedWalls) ? r.blockedWalls.filter((w): w is Wall => WALLS.includes(w as Wall)) : [],
  };
}

function readStorage(): QuoteState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultQuote;
    const parsed = JSON.parse(raw) as Partial<QuoteState>;
    return {
      client: { ...emptyClient, ...parsed.client },
      packageKey: PACKAGES.some((p) => p.key === parsed.packageKey)
        ? (parsed.packageKey as TierKey)
        : defaultQuote.packageKey,
      priceOverride:
        typeof parsed.priceOverride === "number" && parsed.priceOverride > 0
          ? parsed.priceOverride
          : null,
      plan: isPlan(parsed.plan) ? parsed.plan : null,
      scalePxPerFt:
        typeof parsed.scalePxPerFt === "number" && parsed.scalePxPerFt > 0 ? parsed.scalePxPerFt : null,
      rooms: Array.isArray(parsed.rooms)
        ? parsed.rooms.map(toRoom).filter((r): r is Room => r !== null)
        : [],
      savedAt: parsed.savedAt ?? null,
    };
  } catch {
    return defaultQuote;
  }
}

function writeStorage(next: QuoteState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the quote still works for this session.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): QuoteState {
  if (!loaded) {
    state = readStorage();
    loaded = true;
  }
  return state;
}

function getServerSnapshot(): QuoteState {
  return defaultQuote;
}

function update(patch: Partial<Omit<QuoteState, "savedAt">>) {
  getSnapshot();
  state = { ...state, ...patch, savedAt: new Date().toISOString() };
  writeStorage(state);
  listeners.forEach((l) => l());
}

export function useQuote(): QuoteState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** True once the browser has taken over from the server render. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export const quoteActions = {
  setClient: (client: ClientForm) => update({ client }),
  setPackage: (packageKey: TierKey) => update({ packageKey, priceOverride: null }),
  setPriceOverride: (priceOverride: number | null) => update({ priceOverride }),
  /** A different plan means the rooms marked on the old one no longer apply. */
  setPlan: (plan: PlanImage | null) => update({ plan, rooms: [], scalePxPerFt: null }),
  /**
   * Sets the plan-wide scale. Rooms without a typed size (or already following the scale)
   * take their size from it; rooms whose size was typed are left alone.
   */
  setScale: (scalePxPerFt: number | null) =>
    update({
      scalePxPerFt,
      rooms:
        scalePxPerFt === null
          ? getSnapshot().rooms
          : getSnapshot().rooms.map((r) =>
              r.autoSize || !r.sizeSet
                ? { ...r, ...sizeFromScale(r, scalePxPerFt), sizeSet: true, autoSize: true }
                : r,
            ),
    }),
  addRoom: (room: Room) => update({ rooms: [...getSnapshot().rooms, room] }),
  updateRoom: (id: string, patch: Partial<Omit<Room, "id">>) =>
    update({
      rooms: getSnapshot().rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }),
  deleteRoom: (id: string) =>
    update({ rooms: getSnapshot().rooms.filter((r) => r.id !== id) }),
  reset: () => {
    state = { ...defaultQuote };
    loaded = true;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    listeners.forEach((l) => l());
  },
};

/** The price in ₹ Lakhs actually used for this quote. */
export function effectivePrice(quote: QuoteState): number {
  if (quote.priceOverride !== null) return quote.priceOverride;
  return PACKAGES.find((p) => p.key === quote.packageKey)!.price;
}
