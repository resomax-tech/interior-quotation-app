/**
 * Auto-placement engine: given a room (type, real size, doors and windows) and a package,
 * decide where each catalogue unit goes. Pure functions, no React, no browser.
 *
 * All coordinates are in FEET, relative to the room's top-left corner
 * (x grows to the right, y grows downwards).
 *
 * Rules (first layout only; the designer adjusts it in M6):
 *  - Units stand against the walls and never overlap.
 *  - Units are spread over the walls: a wall that is already busy scores worse.
 *  - Door swings are kept clear. Tall units (wardrobes, tall unit ...) avoid windows.
 *  - A window seat goes centred under a window.
 *  - The bed goes headboard-to-wall, centred, with a bedside table on each side,
 *    on a solid wall (no door, no window) when there is one.
 *  - If the user picked a "main wall" for the room, the bed, TV unit and
 *    kitchen base counter go there first.
 *  - A panel sits on the wall behind the unit it is anchored to.
 *  - Overhead cabinets and lofts sit above the base counter they belong to.
 *  - Items that do not fit at full length are shortened, or reported if nothing fits.
 *  - "scope" items (electrical, tiles ...) are listed only, nothing is drawn.
 */

import {
  includedItems,
  isIncluded,
  type CatalogItem,
  type ItemKind,
  type RoomTypeKey,
  type TierKey,
} from "./catalog";

export type Wall = "top" | "right" | "bottom" | "left";
export const WALLS: Wall[] = ["top", "right", "bottom", "left"];

/**
 * A door or window on one wall of a room.
 * `at` is the centre of the opening, in feet from the wall's start
 * (the left end of the top and bottom walls, the top end of the left and right walls).
 */
export interface Opening {
  id: string;
  kind: "door" | "window";
  wall: Wall;
  at: number;
  width: number;
  /** Doors only. "in" (default) swings into the room, "out" swings outside it. */
  swing?: "in" | "out";
  /** Doors only. Which end of the opening the hinge is on (default "start"). */
  hinge?: "start" | "end";
}

export interface RoomSpec {
  id: string;
  type: RoomTypeKey;
  /** Real width (along x) and length (along y) in feet. */
  ftW: number;
  ftH: number;
  openings?: Opening[];
  /** The wall the bed, TV unit or kitchen base counter should prefer. */
  mainWall?: Wall | null;
  /** Walls to keep free of floor units (e.g. furniture already printed on the plan). */
  blockedWalls?: Wall[];
}

export interface PlacedUnit {
  /** Unique within the quote: roomId:itemKey:index */
  id: string;
  roomId: string;
  itemKey: string;
  label: string;
  kind: ItemKind;
  /** Footprint in feet, relative to the room's top-left corner. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The wall this unit stands against (its back). */
  wall: Wall;
  /** 1-based when an item has several copies (bed side tables). */
  copy: number;
  /** Size as printed in the package, e.g. "6' × 1.5'". */
  quoted: string;
  /** "ok", or "shortened" when it had to be made shorter than the package size. */
  status: "ok" | "shortened";
}

export interface RoomPlacement {
  roomId: string;
  units: PlacedUnit[];
  /** Included items that are only listed in the quotation (nothing to draw). */
  listed: CatalogItem[];
  /** Plain-language problems, e.g. "Base Counter does not fit". */
  warnings: string[];
}

const STEP = 0.25;
const EPS = 0.001;
const DEFAULT_DEPTH = 1.5;
/** Items as tall as a person: they should not block a window. */
const TALL = new Set(["wardrobe", "tall", "crockery", "dressing", "pooja"]);
/** Items that go on the "main wall" when the user picks one. */
const FEATURE = new Set(["bed", "tv_unit", "tvconsole", "base"]);

/* ---------- geometry helpers ---------- */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
}

function inside(r: Rect, room: RoomSpec): boolean {
  return r.x >= -EPS && r.y >= -EPS && r.x + r.w <= room.ftW + EPS && r.y + r.h <= room.ftH + EPS;
}

/** Rectangle of a unit of `length` × `depth`, standing against `wall`, starting `s` feet along it. */
function wallRect(room: RoomSpec, wall: Wall, s: number, length: number, depth: number): Rect {
  switch (wall) {
    case "top":
      return { x: s, y: 0, w: length, h: depth };
    case "bottom":
      return { x: s, y: room.ftH - depth, w: length, h: depth };
    case "left":
      return { x: 0, y: s, w: depth, h: length };
    case "right":
      return { x: room.ftW - depth, y: s, w: depth, h: length };
  }
}

export function wallLength(room: { ftW: number; ftH: number }, wall: Wall): number {
  return wall === "top" || wall === "bottom" ? room.ftW : room.ftH;
}

/** Walls ordered longest first (ties: top, left, bottom, right). */
function wallsLongestFirst(room: RoomSpec): Wall[] {
  const base: Wall[] = ["top", "left", "bottom", "right"];
  return [...base].sort((a, b) => wallLength(room, b) - wallLength(room, a));
}

/** Distance along the wall at which a rect starts. */
function startAlong(r: Rect, wall: Wall): number {
  return wall === "top" || wall === "bottom" ? r.x : r.y;
}

/* ---------- item sizes ---------- */

function quotedOf(item: CatalogItem, tier: TierKey): string {
  const v = item.tiers[tier];
  if (Array.isArray(v)) return `${v[0]}' × ${v[1]}'`;
  return "";
}

/** Length along the wall and depth into the room, in feet. */
function footprintOf(item: CatalogItem, tier: TierKey): { length: number; depth: number } {
  const v = item.tiers[tier];
  const quotedWidth = Array.isArray(v) ? (v as readonly [number, number])[0] : undefined;
  return {
    length: item.pw ?? quotedWidth ?? 2,
    depth: item.pd ?? DEFAULT_DEPTH,
  };
}

/* ---------- main entry ---------- */

export function placeRoom(room: RoomSpec, tier: TierKey): RoomPlacement {
  const included = includedItems(room.type, tier);
  const units: PlacedUnit[] = [];
  const warnings: string[] = [];
  const listed = included.filter((i) => i.kind === "scope");
  const openings = (room.openings ?? []).filter((o) => o.width > 0);
  const doors = openings.filter((o) => o.kind === "door");
  const windows = openings.filter((o) => o.kind === "window");

  /** Floor space that must stay clear: the area a door swings into (a strip if it opens outwards). */
  const doorZones: Rect[] = doors.map((d) =>
    wallRect(room, d.wall, d.at - d.width / 2, d.width, d.swing === "out" ? 1.5 : d.width),
  );
  /** Under a window, tall units are not wanted. */
  const windowZones: Rect[] = windows.map((w) => wallRect(room, w.wall, w.at - w.width / 2, w.width, 4));

  /** Everything that physically blocks floor space (panels, overheads and lofts do not). */
  const solid = (): Rect[] => [...doorZones, ...units.filter((u) => u.kind === "floor")];
  const byItem = new Map<string, PlacedUnit[]>();
  /** Feet of wall already used, per wall. */
  const used: Record<Wall, number> = { top: 0, right: 0, bottom: 0, left: 0 };

  function push(item: CatalogItem, copy: number, r: Rect, wall: Wall, status: "ok" | "shortened") {
    const unit: PlacedUnit = {
      id: `${room.id}:${item.key}:${copy}`,
      roomId: room.id,
      itemKey: item.key,
      label: item.label,
      kind: item.kind,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      wall,
      copy,
      quoted: quotedOf(item, tier),
      status,
    };
    units.push(unit);
    byItem.set(item.key, [...(byItem.get(item.key) ?? []), unit]);
    if (item.kind === "floor") used[wall] += wallLength(room, wall) > 0 ? (wall === "top" || wall === "bottom" ? r.w : r.h) : 0;
  }

  const isBlocked = (wall: Wall) => room.blockedWalls?.includes(wall) ?? false;
  const wallHas = (list: Opening[], wall: Wall) => list.some((o) => o.wall === wall);
  const rank = new Map(wallsLongestFirst(room).map((w, n) => [w, n] as const));

  /** How good a wall is for this item (lower is better). */
  function wallScore(item: CatalogItem, wall: Wall): number {
    let score = (used[wall] / Math.max(1, wallLength(room, wall))) * 4 + (rank.get(wall) ?? 0) * 0.1;
    if (TALL.has(item.key) && wallHas(windows, wall)) score += 3;
    if (wallHas(doors, wall)) score += 0.5;
    if (room.mainWall === wall && FEATURE.has(item.key)) score -= 10;
    return score;
  }

  /** Best free spot for an item, trying the full length first and then shorter. */
  function findBest(
    item: CatalogItem,
    length: number,
    depth: number,
    blockers: () => Rect[],
  ): { rect: Rect; wall: Wall; shortened: boolean } | null {
    const minLength = Math.min(length, Math.max(1, Math.floor(length * 0.5 * 2) / 2));
    const tall = TALL.has(item.key);
    for (let len = length; len >= minLength - EPS; len = Math.round((len - 0.5) * 100) / 100) {
      let best: { rect: Rect; wall: Wall; score: number } | null = null;
      for (const wall of WALLS) {
        if (isBlocked(wall)) continue;
        const max = wallLength(room, wall) - len;
        for (let s = 0; s <= max + EPS; s += STEP) {
          const rect = wallRect(room, wall, s, len, depth);
          if (!inside(rect, room)) continue;
          if (blockers().some((b) => overlaps(rect, b))) continue;
          let score = wallScore(item, wall) + s * 0.001;
          if (tall && windowZones.some((z) => overlaps(rect, z))) score += 2;
          if (!best || score < best.score - EPS) best = { rect, wall, score };
        }
      }
      if (best) return { rect: best.rect, wall: best.wall, shortened: len < length - EPS };
      if (len - 0.5 < minLength - EPS) break;
    }
    return null;
  }

  function warn(item: CatalogItem, text: string) {
    warnings.push(`${item.label}: ${text}`);
  }

  // Bed (and side tables) first: they decide how the rest of the room is used.
  const bed = included.find((i) => i.special === "bed");
  const bedside = included.find((i) => i.special === "bedside");

  if (bed) {
    const { length, depth } = footprintOf(bed, tier);
    const needSides = bedside ? footprintOf(bedside, tier).length * 2 : 0;
    const candidates = WALLS.filter((w) => !isBlocked(w)).filter((w) => {
      const across = w === "top" || w === "bottom" ? room.ftH : room.ftW;
      return wallLength(room, w) >= length && across >= depth + 2.5;
    }).filter((w) => {
      const s = (wallLength(room, w) - length) / 2;
      const r = wallRect(room, w, s, length, depth);
      return !doorZones.some((z) => overlaps(r, z));
    });
    const bedScore = (w: Wall) => {
      let score = 0;
      if (room.mainWall === w) score -= 10;
      if (wallLength(room, w) < length + needSides) score += 4;
      if (wallHas(doors, w)) score += 2;
      if (wallHas(windows, w)) score += 1.5;
      // Prefer the shorter wall so the bed points down the room.
      return score + wallLength(room, w) * 0.01;
    };
    const wall = [...candidates].sort((a, b) => bedScore(a) - bedScore(b))[0];
    if (!wall) {
      warn(bed, "the room is too small to take the bed (or a door blocks it)");
    } else {
      const s = (wallLength(room, wall) - length) / 2;
      push(bed, 1, wallRect(room, wall, s, length, depth), wall, "ok");
      if (bedside) {
        const side = footprintOf(bedside, tier);
        const qty = bedside.qty ?? 1;
        const spots = [s - side.length, s + length];
        for (let c = 0; c < qty; c++) {
          const at = spots[c];
          const r = at === undefined ? null : wallRect(room, wall, at, side.length, side.depth);
          if (r && inside(r, room) && !solid().some((b) => overlaps(r, b))) {
            push(bedside, c + 1, r, wall, "ok");
          } else {
            warn(bedside, `no space beside the bed for table ${c + 1}`);
          }
        }
      }
    }
  }

  // Floor items, largest first so the big units get the long walls.
  const floorItems = included
    .filter((i) => i.kind === "floor" && !i.special)
    // Window seats first (they have a fixed spot under the window), then biggest to smallest.
    .sort(
      (a, b) =>
        Number(b.key === "windowseat") - Number(a.key === "windowseat") ||
        footprintOf(b, tier).length - footprintOf(a, tier).length,
    );

  for (const item of floorItems) {
    const { length, depth } = footprintOf(item, tier);
    const copies = item.qty ?? 1;
    for (let c = 1; c <= copies; c++) {
      let found: { rect: Rect; wall: Wall; shortened: boolean } | null = null;

      // A window seat goes centred under a window, when one is marked.
      if (item.key === "windowseat" && windows.length > 0) {
        for (const w of windows) {
          const s = Math.min(Math.max(0, w.at - length / 2), Math.max(0, wallLength(room, w.wall) - length));
          const rect = wallRect(room, w.wall, s, length, depth);
          if (inside(rect, room) && !solid().some((b) => overlaps(rect, b))) {
            found = { rect, wall: w.wall, shortened: false };
            break;
          }
        }
      }

      found ??= findBest(item, length, depth, solid);
      if (!found) {
        warn(item, "does not fit in this room");
        continue;
      }
      if (found.shortened) {
        const len = found.wall === "top" || found.wall === "bottom" ? found.rect.w : found.rect.h;
        warn(item, `shortened to ${Math.round(len * 10) / 10}' to fit`);
      }
      push(item, c, found.rect, found.wall, found.shortened ? "shortened" : "ok");
    }
  }

  // Items that sit on or behind another item (panels, overhead cabinets, lofts).
  const anchored = included.filter((i) => (i.kind === "panel" || i.kind === "over" || i.kind === "loft") && i.anchor);
  for (const item of anchored) {
    const base = byItem.get(item.anchor as string)?.[0];
    if (!base) {
      warn(item, `skipped because ${item.anchor} could not be placed`);
      continue;
    }
    const { length, depth } = footprintOf(item, tier);
    const baseLen = base.wall === "top" || base.wall === "bottom" ? base.w : base.h;
    const len = Math.min(length, item.kind === "panel" ? length : baseLen);
    const baseStart = startAlong(base, base.wall);
    const s = item.align === "center" ? baseStart + (baseLen - len) / 2 : baseStart;
    const r = wallRect(room, base.wall, Math.max(0, s), len, depth);
    push(item, 1, r, base.wall, len < length - EPS ? "shortened" : "ok");
  }

  // Free-standing wall panels: the entrance panel goes round the first door, others anywhere clear.
  const loosePanels = included.filter((i) => i.kind === "panel" && !i.anchor);
  for (const item of loosePanels) {
    const { length, depth } = footprintOf(item, tier);
    const panels = () => units.filter((u) => u.kind === "panel");

    if (item.key === "entrance" && doors.length > 0) {
      const d = doors[0];
      const s = Math.min(Math.max(0, d.at - length / 2), Math.max(0, wallLength(room, d.wall) - length));
      const rect = wallRect(room, d.wall, s, length, depth);
      if (inside(rect, room)) {
        push(item, 1, rect, d.wall, "ok");
        continue;
      }
    }

    const found = findBest(item, length, depth, panels);
    if (found) push(item, 1, found.rect, found.wall, found.shortened ? "shortened" : "ok");
    else warn(item, "does not fit in this room");
  }

  // Keep a stable, readable order.
  const order = new Map(included.map((i, n) => [i.key, n] as const));
  units.sort((a, b) => (order.get(a.itemKey) ?? 0) - (order.get(b.itemKey) ?? 0) || a.copy - b.copy);

  return { roomId: room.id, units, listed, warnings };
}

export function placeAll(rooms: RoomSpec[], tier: TierKey): RoomPlacement[] {
  return rooms.map((r) => placeRoom(r, tier));
}

/** Items of this room type that the package does not include (for "not in this package" hints). */
export function excludedCount(type: RoomTypeKey, tier: TierKey): number {
  return includedItems(type, "platinum").filter((i) => !isIncluded(i.tiers[tier])).length;
}
