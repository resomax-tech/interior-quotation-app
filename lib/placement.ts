import { ITEMS, fmtSize, itemsFor, type Item } from "./catalog";
import type {
  Check,
  PlacedUnit,
  Quote,
  Rect,
  Room,
  RoomResult,
  TierId,
  Unplaced,
  Vastu,
  Wall,
} from "./types";

/** Walkway kept open next to any unit, and the clear square in front of the door. */
export const CLEAR = 3;
const EPS = 0.01;
const WALLS: Wall[] = ["N", "E", "S", "W"];

/* ---------------------------------------------------------------------------
 * Vastu. A plan wall is named by where it is on the page (N = top). `Vastu.north` says which page wall
 * faces true North, so each wall gets a compass direction. Vastu only adds a preference to the placement score:
 * it steers an item to a better wall when one fits, and never stops an item from fitting.
 * ------------------------------------------------------------------------- */

export type Compass = "N" | "E" | "S" | "W";
export const COMPASS_NAME: Record<Compass, string> = {
  N: "North",
  E: "East",
  S: "South",
  W: "West",
};

/** The compass direction a page wall faces, given the page wall that faces North. */
export const compassOf = (north: Wall, wall: Wall): Compass =>
  WALLS[(WALLS.indexOf(wall) - WALLS.indexOf(north) + 4) % 4];

type Rule = Record<Compass, number>;

/**
 * What suits each kind of unit, by the direction of the wall it stands on. Higher is better.
 * Common Vastu guidance used by designers; the numbers can be tuned.
 */
const VASTU_TABLE: {
  label: string;
  why: string;
  match: (i: Item) => boolean;
  rule: Rule;
}[] = [
  {
    label: "Bed head",
    why: "sleep with the head to the south, west or east, never north",
    match: (i) => i.place === "bed",
    rule: { S: 4, W: 3, E: 2, N: -10 },
  },
  {
    label: "Kitchen counter",
    why: "the cook faces east; cooking in the south-east",
    match: (i) => i.place === "counter",
    rule: { E: 2, S: 1.5, W: 0.5, N: 0 },
  },
  {
    label: "Pooja unit",
    why: "north and east are the pooja directions; avoid south",
    match: (i) => /pooja/i.test(i.name),
    rule: { N: 2, E: 2, W: 0, S: -2 },
  },
  {
    label: "Shoe rack",
    why: "south and west; keep it away from the north and east",
    match: (i) => /shoe/i.test(i.name),
    rule: { S: 1, W: 1, N: -1, E: -1 },
  },
  {
    label: "Study table",
    why: "the student faces east or north, so the table is on the west or south wall",
    match: (i) => /study/i.test(i.name),
    rule: { W: 1.5, S: 1.5, N: 0, E: -0.5 },
  },
  {
    label: "TV unit",
    why: "fire element: south-east side",
    match: (i) => /tv/i.test(i.name),
    rule: { S: 1.2, E: 1, W: 0, N: 0 },
  },
  {
    label: "Tall storage (wardrobes, crockery)",
    why: "heavy storage in the south and west",
    match: (i) => i.place === "tall",
    rule: { S: 1.5, W: 1.5, N: -1, E: -1 },
  },
];

/** What suits each kind of unit, by the direction of the wall it stands on. Higher is better. */
function vastuRule(item: Item): { rule: Rule; label: string } | null {
  const r = VASTU_TABLE.find((t) => t.match(item));
  return r ? { rule: r.rule, label: r.label.toLowerCase() } : null;
}

/** The Vastu rules in words, for the internal sheet: best directions first, and the ones to avoid. */
export function vastuSummary(): {
  label: string;
  best: string;
  avoid: string;
  why: string;
}[] {
  const dirs = (rule: Rule, keep: (n: number) => boolean) =>
    (Object.keys(rule) as Compass[])
      .filter((d) => keep(rule[d]))
      .sort((x, y) => rule[y] - rule[x])
      .map((d) => COMPASS_NAME[d])
      .join(", ");
  return VASTU_TABLE.map((t) => ({
    label: t.label,
    best: dirs(t.rule, (n) => n >= 1) || "no preference",
    avoid: dirs(t.rule, (n) => n < 0) || "none",
    why: t.why,
  }));
}

/** Score added for putting `item` on these page walls (the best of them, for an L-shaped run). */
function vastuBonus(
  vastu: Vastu | undefined,
  item: Item,
  walls: Wall[],
): number {
  if (!vastu?.on || walls.length === 0) return 0;
  const r = vastuRule(item);
  if (!r) return 0;
  return Math.max(...walls.map((w) => r.rule[compassOf(vastu.north, w)]));
}

export const wallLen = (room: Room, wall: Wall) =>
  wall === "N" || wall === "S" ? room.w : room.l;

export function rectOn(
  room: Room,
  wall: Wall,
  pos: number,
  len: number,
  depth: number,
): Rect {
  switch (wall) {
    case "N":
      return { x: pos, y: 0, w: len, h: depth };
    case "S":
      return { x: pos, y: room.l - depth, w: len, h: depth };
    case "W":
      return { x: 0, y: pos, w: depth, h: len };
    case "E":
      return { x: room.w - depth, y: pos, w: depth, h: len };
  }
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w - EPS &&
  b.x < a.x + a.w - EPS &&
  a.y < b.y + b.h - EPS &&
  b.y < a.y + a.h - EPS;

const insideRoom = (r: Rect, room: Room) =>
  r.x >= -EPS &&
  r.y >= -EPS &&
  r.x + r.w <= room.w + EPS &&
  r.y + r.h <= room.l + EPS;

export const doorZone = (room: Room) =>
  rectOn(room, room.door.wall, room.door.offset, room.door.width, CLEAR);
/** The clear square in front of every door of the room, the main door and any others. */
export const doorZones = (room: Room) =>
  [...(room.noDoor ? [] : [room.door]), ...(room.doors ?? [])].map((d) =>
    rectOn(room, d.wall, d.offset, d.width, CLEAR),
  );
const windowRect = (room: Room, i: number) => {
  const w = room.windows[i];
  return rectOn(room, w.wall, w.offset, w.width, 0.5);
};

/** Gap between two rects measured only where they face each other; null when they do not face. */
function facingGap(a: Rect, b: Rect): number | null {
  const gapX = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
  const gapY = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
  if (gapX < -EPS && gapY > EPS) return gapY;
  if (gapY < -EPS && gapX > EPS) return gapX;
  return null;
}

const walkOK = (r: Rect, others: Rect[]) =>
  others.every((o) => {
    const g = facingGap(r, o);
    return g === null || g >= CLEAR - EPS;
  });

interface Ctx {
  room: Room;
  floor: Rect[];
  door: Rect[];
  windows: Rect[];
  /** set for items that belong along an open side (a breakfast counter divides a kitchen from the dining area) */
  allowOpen?: boolean;
  vastu?: Vastu;
}

/** True when a rect touches a side of the room that is open to the next space (no wall to put a unit against). */
function touchesOpen(room: Room, r: Rect): boolean {
  const open = room.open;
  if (!open || open.length === 0) return false;
  return (
    (open.includes("N") && r.y <= EPS) ||
    (open.includes("S") && r.y + r.h >= room.l - EPS) ||
    (open.includes("W") && r.x <= EPS) ||
    (open.includes("E") && r.x + r.w >= room.w - EPS)
  );
}

function valid(ctx: Ctx, r: Rect, avoidWindows: boolean) {
  if (!insideRoom(r, ctx.room)) return false;
  if (!ctx.allowOpen && touchesOpen(ctx.room, r)) return false;
  if (ctx.door.some((d) => overlaps(r, d))) return false;
  if (ctx.floor.some((f) => overlaps(r, f))) return false;
  if (avoidWindows && ctx.windows.some((w) => overlaps(r, w))) return false;
  return walkOK(r, ctx.floor);
}

function positions(L: number, len: number): number[] {
  const out = [0, L - len];
  for (let p = 0.5; p < L - len; p += 0.5) out.push(p);
  return out.filter((p, i, a) => p >= -EPS && a.indexOf(p) === i);
}

const perp = (room: Room, wall: Wall) =>
  wall === "N" || wall === "S" ? room.l : room.w;

const isHoriz = (r: Rect) => r.w >= r.h;

/** thin strip along the wall side of a run rect */
function onWall(room: Room, r: Rect, thick: number): Rect {
  if (isHoriz(r))
    return {
      x: r.x,
      y: r.y < EPS ? r.y : Math.min(r.y + r.h - thick, room.l - thick),
      w: r.w,
      h: thick,
    };
  return {
    x: r.x < EPS ? r.x : Math.min(r.x + r.w - thick, room.w - thick),
    y: r.y,
    w: thick,
    h: r.h,
  };
}

/** cut `deficit` feet off a run, away from its corner */
function trimRuns(rects: Rect[], deficit: number): Rect[] {
  const out = rects.map((r) => ({ ...r }));
  let left = deficit;
  for (let i = out.length - 1; i >= 0 && left > EPS; i--) {
    const r = out[i];
    const len = isHoriz(r) ? r.w : r.h;
    const cut = Math.min(len, left);
    left -= cut;
    if (isHoriz(r)) {
      if (r.x < EPS) r.w -= cut;
      else {
        r.x += cut;
        r.w -= cut;
      }
    } else if (out.length > 1 && i === 1 && r.y <= out[0].h + EPS) {
      r.h -= cut;
    } else if (r.y < EPS || out.length === 1) {
      r.h -= cut;
    } else {
      r.y += cut;
      r.h -= cut;
    }
  }
  return out.filter((r) => r.w > EPS && r.h > EPS);
}

interface Anchor {
  rects: Rect[];
  wall?: Wall;
  pos?: number;
  len: number;
}

function sizeOf(item: Item, tier: TierId): [number, number] | null {
  const v = item.tiers[tier];
  return Array.isArray(v) ? v : null;
}

const PRIORITY: Record<string, number> = {
  bed: 0,
  counter: 1,
  bedside: 2,
  tall: 3,
  seat: 2.5,
  wall: 4,
  overlay: 9,
  none: 10,
};

// ---------------------------------------------------------------------------
// Placement search: enumerate every valid spot for each item, score the spots
// like a designer would, and keep the best few partial layouts (beam search).
// ---------------------------------------------------------------------------

const OPPOSITE: Record<Wall, Wall> = { N: "S", S: "N", E: "W", W: "E" };
const horizontal = (w: Wall) => w === "N" || w === "S";

interface WallHit {
  rect: Rect;
  wall: Wall;
  pos: number;
}

function enumWall(
  ctx: Ctx,
  len: number,
  depth: number,
  avoidWindows: boolean,
): WallHit[] {
  const out: WallHit[] = [];
  for (const wall of WALLS) {
    const L = wallLen(ctx.room, wall);
    if (len > L + EPS || depth + CLEAR > perp(ctx.room, wall) + EPS) continue;
    for (const pos of positions(L, len)) {
      const rect = rectOn(ctx.room, wall, pos, len, depth);
      if (valid(ctx, rect, avoidWindows)) out.push({ rect, wall, pos });
    }
  }
  return out;
}

/** Penalise unusable slivers (under 1.5') beside a unit, reward sitting flush against a corner or neighbour. */
function sliverScore(ctx: Ctx, h: WallHit, len: number): number {
  const hor = horizontal(h.wall);
  const L = wallLen(ctx.room, h.wall);
  const a = h.pos;
  const b = h.pos + len;
  const ax = (r: Rect): [number, number] =>
    hor ? [r.x, r.x + r.w] : [r.y, r.y + r.h];
  const pr = (r: Rect): [number, number] =>
    hor ? [r.y, r.y + r.h] : [r.x, r.x + r.w];
  const [p0, p1] = pr(h.rect);
  let left = a;
  let right = L - b;
  for (const o of [...ctx.floor, ...ctx.door]) {
    const [q0, q1] = pr(o);
    if (!(q0 < p1 - EPS && p0 < q1 - EPS)) continue;
    const [oa, ob] = ax(o);
    if (ob <= a + EPS) left = Math.min(left, a - ob);
    else if (oa >= b - EPS) right = Math.min(right, oa - b);
  }
  return [left, right].reduce(
    (s, g) => s + (g < EPS ? 0.5 : g < 1.5 ? -2 : 0),
    0,
  );
}

function wallScore(ctx: Ctx, item: Item, h: WallHit, len: number): number {
  const { room } = ctx;
  const L = wallLen(room, h.wall);
  let s =
    sliverScore(ctx, h, len) + 0.1 * L + vastuBonus(ctx.vastu, item, [h.wall]);
  if (/tv/i.test(item.name)) {
    // TV: centred on a wall, off the windows, facing the room from the far side of the door
    s -= 0.4 * Math.abs(h.pos + len / 2 - L / 2);
    if (ctx.windows.some((w) => overlaps(h.rect, w))) s -= 2;
    s +=
      h.wall === OPPOSITE[room.door.wall]
        ? 1.5
        : h.wall === room.door.wall
          ? -1
          : 0;
  }
  if (item.place === "tall" && h.wall === room.door.wall) s -= 0.5;
  return s;
}

/** Free floor that cannot be walked to from the door, and units with no walkable side. */
export function accessIssues(
  room: Room,
  floor: Rect[],
  exempt: Rect[] = [],
): { inaccessible: number; cutOff: number } {
  const nx = Math.max(1, Math.round(room.w * 2));
  const ny = Math.max(1, Math.round(room.l * 2));
  const at = (i: number, j: number) => j * nx + i;
  const cx = (i: number) => (i + 0.5) / 2;
  const inside = (r: Rect, x: number, y: number) =>
    x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  const occ = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      if (floor.some((r) => inside(r, cx(i), cx(j)))) occ[at(i, j)] = 1;
  const seen = new Uint8Array(nx * ny);
  const dz = doorZones(room);
  const queue: number[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!occ[at(i, j)] && dz.some((z) => inside(z, cx(i), cx(j)))) {
        seen[at(i, j)] = 1;
        queue.push(at(i, j));
      }
    }
  }
  const steps: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let h = 0; h < queue.length; h++) {
    const c = queue[h];
    const i = c % nx;
    const j = Math.floor(c / nx);
    for (const [di, dj] of steps) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const k = at(ni, nj);
      if (!occ[k] && !seen[k]) {
        seen[k] = 1;
        queue.push(k);
      }
    }
  }
  let free = 0;
  for (let k = 0; k < occ.length; k++) if (!occ[k]) free++;
  const cutOff = free === 0 ? 0 : (free - queue.length) / free;
  let inaccessible = 0;
  for (const r of floor) {
    // bedside tables are reached from the bed, so they need no walkway of their own
    if (
      exempt.some(
        (e) => e.x === r.x && e.y === r.y && e.w === r.w && e.h === r.h,
      )
    )
      continue;
    let ok = false;
    for (let j = 0; j < ny && !ok; j++) {
      for (let i = 0; i < nx && !ok; i++) {
        if (!seen[at(i, j)]) continue;
        const x = cx(i);
        const y = cx(j);
        if (
          x > r.x - 0.5 &&
          x < r.x + r.w + 0.5 &&
          y > r.y - 0.5 &&
          y < r.y + r.h + 0.5
        )
          ok = true;
      }
    }
    if (!ok) inaccessible++;
  }
  return { inaccessible, cutOff };
}

const reachPenalty = (room: Room, floor: Rect[], exempt: Rect[]) => {
  const a = accessIssues(room, floor, exempt);
  return 4 * a.inaccessible + 10 * a.cutOff;
};

interface Placed {
  item: Item;
  rect: Rect;
  wall?: Wall;
  size?: string;
}
interface Fail {
  item: Item;
  reason: string;
}
interface State {
  placed: Placed[];
  floor: Rect[];
  fails: Fail[];
  anchors: Record<string, Anchor>;
  sides: Rect[];
  bedOk: boolean;
  score: number;
}
interface Cand {
  placed: Placed[];
  anchor?: Anchor;
  sides?: Rect[];
  score: number;
}

function counterCands(
  ctx: Ctx,
  item: Item,
  total: number,
  tier: TierId,
): Cand[] {
  const d = item.depth;
  const { room } = ctx;
  const spansWindow = (rects: Rect[]) =>
    rects.some((r) => ctx.windows.some((w) => overlaps(r, w)));
  const out: Cand[] = [];
  for (const h of enumWall(ctx, total, d, false)) {
    out.push({
      placed: [{ item, rect: h.rect, wall: h.wall }],
      anchor: { rects: [h.rect], wall: h.wall, pos: h.pos, len: total },
      score:
        wallScore(ctx, item, h, total) +
        (spansWindow([h.rect]) ? 2 : 0) -
        (h.wall === room.door.wall ? 1 : 0),
    });
  }
  const { w, l } = room;
  const runs: Rect[][] = [];
  const addL = (sH: number, sV: number) => {
    if (sH <= 0 || sV <= 0 || sH > w + EPS || sV > l - d + EPS) return;
    runs.push([
      { x: 0, y: 0, w: sH, h: d },
      { x: 0, y: d, w: d, h: sV },
    ]);
    runs.push([
      { x: w - sH, y: 0, w: sH, h: d },
      { x: w - d, y: d, w: d, h: sV },
    ]);
    runs.push([
      { x: 0, y: l - d, w: sH, h: d },
      { x: 0, y: l - d - sV, w: d, h: sV },
    ]);
    runs.push([
      { x: w - sH, y: l - d, w: sH, h: d },
      { x: w - d, y: l - d - sV, w: d, h: sV },
    ]);
  };
  addL(w, total - w);
  addL(total - (l - d), l - d);
  // every other split of the run between the two walls, so a door, window or open side can be worked around
  for (let sH = 2; sH <= w + EPS; sH += 0.5) {
    const sV = total - sH;
    if (sV >= 2 - EPS && sH !== w && sV !== l - d) addL(sH, sV);
  }
  const hitsDoorWall = (run: Rect[]) =>
    run.some((r) => {
      switch (room.door.wall) {
        case "N":
          return r.y <= EPS;
        case "S":
          return r.y + r.h >= room.l - EPS;
        case "W":
          return r.x <= EPS;
        case "E":
          return r.x + r.w >= room.w - EPS;
      }
    });
  for (const run of runs) {
    const own: Rect[] = [];
    let ok = true;
    for (const r of run) {
      if (!valid({ ...ctx, floor: [...ctx.floor, ...own] }, r, false)) {
        ok = false;
        break;
      }
      own.push(r);
    }
    if (!ok) continue;
    out.push({
      placed: run.map((r, i) => ({
        item,
        rect: r,
        size: i === 0 ? fmtSize(item.tiers[tier]) : "L-run",
      })),
      anchor: { rects: run, len: total },
      // flush full-wall legs and a window span are good; running along the door wall is not; both legs should be usable lengths
      score:
        vastuBonus(ctx.vastu, item, runWalls(run)) +
        (spansWindow(run) ? 2 : 0) +
        (run[0].w >= w - EPS || run[1].h >= l - d - EPS ? 0.3 : 0) -
        (hitsDoorWall(run) ? 0.5 : 0) -
        (Math.min(run[0].w, run[1].h) < 3 ? 0.4 : 0),
    });
  }
  return out;
}

/** The page wall each piece of a run stands against. */
function runWalls(run: Rect[]): Wall[] {
  return run.map((r) =>
    isHoriz(r) ? (r.y < EPS ? "N" : "S") : r.x < EPS ? "W" : "E",
  );
}

function bedCands(
  ctx: Ctx,
  item: Item,
  bw: number,
  bd: number,
  sw: number,
  sd: number,
): Cand[] {
  const { room } = ctx;
  const out: Cand[] = [];
  for (const wall of WALLS) {
    const L = wallLen(room, wall);
    if (bw > L + EPS || bd + CLEAR > perp(room, wall) + EPS) continue;
    const pos = (L - bw) / 2;
    const bed = rectOn(room, wall, pos, bw, bd);
    if (!valid(ctx, bed, false)) continue;
    const s1 = rectOn(room, wall, pos - sw, sw, sd);
    const s2 = rectOn(room, wall, pos + bw, sw, sd);
    const sidesOk =
      L >= bw + 2 * sw - EPS &&
      [s1, s2].every(
        (s) =>
          insideRoom(s, room) &&
          !ctx.door.some((d) => overlaps(s, d)) &&
          !ctx.floor.some((f) => overlaps(s, f)),
      );
    const windowOnWall = room.windows.some((x) => x.wall === wall);
    out.push({
      placed: [{ item, rect: bed, wall }],
      anchor: { rects: [bed], wall, pos, len: bw },
      sides: sidesOk ? [s1, s2] : [],
      score:
        vastuBonus(ctx.vastu, item, [wall]) +
        (sidesOk ? 6 : 0) +
        (windowOnWall ? 0 : 2) +
        (wall === OPPOSITE[room.door.wall]
          ? 1.5
          : wall === room.door.wall
            ? -1.5
            : 0),
    });
  }
  return out;
}

function seatCands(ctx: Ctx, item: Item, len: number): Cand[] {
  const out: Cand[] = [];
  const d = item.depth;
  for (const win of ctx.room.windows) {
    const L = wallLen(ctx.room, win.wall);
    if (len > L + EPS) continue;
    const centre = Math.min(
      Math.max(win.offset + win.width / 2 - len / 2, 0),
      L - len,
    );
    for (const pos of positions(L, len)) {
      if (
        Math.min(pos + len, win.offset + win.width) -
          Math.max(pos, win.offset) <
        Math.min(2, win.width)
      )
        continue;
      const rect = rectOn(ctx.room, win.wall, pos, len, d);
      if (valid(ctx, rect, false)) {
        out.push({
          placed: [{ item, rect, wall: win.wall }],
          anchor: { rects: [rect], wall: win.wall, pos, len },
          score: 4 - 0.3 * Math.abs(pos - centre),
        });
      }
    }
  }
  if (out.length) return out;
  return enumWall(ctx, len, d, false).map((h) => ({
    placed: [{ item, rect: h.rect, wall: h.wall }],
    anchor: { rects: [h.rect], wall: h.wall, pos: h.pos, len },
    score: wallScore(ctx, item, h, len) - 3,
  }));
}

function wallCands(ctx: Ctx, item: Item, len: number): Cand[] {
  const openWalls = ctx.room.open ?? [];
  if (item.onOpen && openWalls.length) {
    const hits = enumWall(
      { ...ctx, allowOpen: true },
      len,
      item.depth,
      false,
    ).filter((h) => openWalls.includes(h.wall));
    if (hits.length) {
      return hits.map((h) => ({
        placed: [{ item, rect: h.rect, wall: h.wall }],
        anchor: { rects: [h.rect], wall: h.wall, pos: h.pos, len },
        score: wallScore(ctx, item, h, len) + 4,
      }));
    }
  }
  return enumWall(ctx, len, item.depth, item.place === "tall").map((h) => ({
    placed: [{ item, rect: h.rect, wall: h.wall }],
    anchor: { rects: [h.rect], wall: h.wall, pos: h.pos, len },
    score: wallScore(ctx, item, h, len),
  }));
}

const BEAM = 5;
const PER_STATE = 4;
const REACH_CHECKS = 8;

function failReason(room: Room, item: Item, a: number): string {
  const longest = Math.max(room.w, room.l);
  if (item.place === "bed")
    return `No wall long enough for a ${a}' bed with a ${CLEAR}' walkway and the door kept clear.`;
  if (item.place === "counter")
    return `A ${a}' counter run (straight or L-shaped, ${item.depth}' deep) does not fit with the door and walkway kept clear.`;
  if (item.place === "seat")
    return "No clear wall for the seating next to a window.";
  if (a > longest + EPS)
    return `Wider than every wall (${a}' against ${longest}').`;
  return `No clear wall for it with a ${CLEAR}' walkway, the door kept clear${item.place === "tall" ? " and off the windows" : ""}.`;
}

function search(room: Room, tier: TierId, order: Item[], vastu?: Vastu): State {
  const base: Ctx = {
    room,
    vastu,
    floor: [],
    door: doorZones(room),
    windows: room.windows.map((_, i) => windowRect(room, i)),
  };
  const steps: Item[] = [];
  for (const it of order)
    for (let k = 0; k < (it.qty ?? 1); k++) steps.push(it);
  let states: State[] = [
    {
      placed: [],
      floor: [],
      fails: [],
      anchors: {},
      sides: [],
      bedOk: false,
      score: 0,
    },
  ];

  for (const item of steps) {
    const [a, b] = sizeOf(item, tier)!;
    const next: State[] = [];
    for (const s of states) {
      const ctx: Ctx = { ...base, floor: s.floor };
      let cands: Cand[];
      if (item.place === "bedside") {
        const used = s.placed.filter((p) => p.item.id === item.id).length;
        const r = s.sides[used];
        cands = r ? [{ placed: [{ item, rect: r }], score: 0 }] : [];
      } else if (item.place === "bed") {
        const sideItem = ITEMS.find(
          (i) => i.place === "bedside" && i.room === room.type,
        );
        const ss = sideItem ? sizeOf(sideItem, tier) : null;
        cands = bedCands(ctx, item, a, b, ss?.[0] ?? 2, ss?.[1] ?? 1.5);
      } else if (item.place === "counter")
        cands = counterCands(ctx, item, a, tier);
      else if (item.place === "seat")
        cands = seatCands(ctx, item, Math.min(Math.max(a, b), 7));
      else cands = wallCands(ctx, item, a);

      if (cands.length === 0) {
        const reason =
          item.place === "bedside"
            ? s.bedOk
              ? "No room beside the bed on that wall."
              : "Bed could not be placed."
            : failReason(room, item, a);
        next.push({
          ...s,
          fails: [...s.fails, { item, reason }],
          score: s.score - 100,
        });
        continue;
      }
      cands.sort((x, y) => y.score - x.score);
      const scored = cands.slice(0, REACH_CHECKS).map((c) => {
        const floor = [...s.floor, ...c.placed.map((p) => p.rect)];
        return {
          c,
          floor,
          total:
            c.score -
            reachPenalty(room, floor, [...s.sides, ...(c.sides ?? [])]),
        };
      });
      scored.sort((x, y) => y.total - x.total);
      for (const { c, floor, total } of scored.slice(0, PER_STATE)) {
        next.push({
          placed: [...s.placed, ...c.placed],
          floor,
          fails: s.fails,
          anchors: c.anchor ? { ...s.anchors, [item.id]: c.anchor } : s.anchors,
          sides: c.sides ?? s.sides,
          bedOk: item.place === "bed" ? true : s.bedOk,
          score: s.score + total,
        });
      }
    }
    const seen = new Set<string>();
    states = next
      .sort((x, y) => y.score - x.score)
      .filter((s) => {
        const key =
          s.placed
            .map(
              (p) =>
                `${p.item.id}${p.rect.x},${p.rect.y},${p.rect.w},${p.rect.h}`,
            )
            .join("|") + s.fails.length;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, BEAM);
  }
  return states[0];
}

const cache = new Map<string, RoomResult>();

/** Same room and package give the same layout, so remember it. */
export function placeRoom(room: Room, tier: TierId, vastu?: Vastu): RoomResult {
  const v = vastu?.on ? vastu : undefined;
  const key = JSON.stringify([
    room.type,
    room.w,
    room.l,
    room.door,
    room.noDoor ?? false,
    room.doors ?? [],
    room.windows,
    tier,
    room.open ?? [],
    v?.north ?? "",
  ]);
  let hit = cache.get(key);
  if (!hit) {
    hit = placeRoomFresh(room, tier, v);
    if (cache.size > 500) cache.clear();
    cache.set(key, hit);
  }
  return { ...hit, room };
}

function placeRoomFresh(room: Room, tier: TierId, vastu?: Vastu): RoomResult {
  const ctx: Ctx = {
    room,
    floor: [],
    door: doorZones(room),
    windows: room.windows.map((_, i) => windowRect(room, i)),
  };
  const items = itemsFor(room.type, tier);
  const units: PlacedUnit[] = [];
  const unplaced: Unplaced[] = [];
  const listed: { name: string; size: string }[] = [];
  const notes: string[] = [];
  const anchors: Record<string, Anchor> = {};
  const expected = items.reduce((s, i) => s + (i.qty ?? 1), 0);

  const add = (
    item: Item,
    r: Rect,
    kind: "floor" | "overlay",
    wall?: Wall,
    size?: string,
  ) => {
    units.push({
      ...r,
      n: 0,
      itemId: item.id,
      name: item.name,
      size: size ?? fmtSize(item.tiers[tier]),
      kind,
      wall,
      anchor: item.anchor,
    });
    if (kind === "floor") ctx.floor.push(r);
  };
  const fail = (item: Item, reason: string) =>
    unplaced.push({
      itemId: item.id,
      name: item.name,
      size: fmtSize(item.tiers[tier]),
      reason,
    });

  const order = [...items]
    .filter(
      (i) => i.place !== "none" && i.place !== "overlay" && sizeOf(i, tier),
    )
    .sort((a, b) => {
      const pa = PRIORITY[a.place];
      const pb = PRIORITY[b.place];
      if (pa !== pb) return pa - pb;
      return (sizeOf(b, tier)?.[0] ?? 0) - (sizeOf(a, tier)?.[0] ?? 0);
    });
  for (const item of items) {
    if (item.place === "none" || !sizeOf(item, tier))
      listed.push({ name: item.name, size: fmtSize(item.tiers[tier]) });
  }

  let best = search(room, tier, order, vastu);
  let vastuUsed = vastu;
  if (vastu && best.fails.length) {
    // Vastu is only a preference: if following it leaves a unit out that fits otherwise, place the room without it
    const plain = search(room, tier, order);
    if (plain.fails.length < best.fails.length) {
      best = plain;
      vastuUsed = undefined;
      notes.push(
        "Vastu was not applied in this room: following it left no space for every unit.",
      );
    }
  }
  for (const p of best.placed) add(p.item, p.rect, "floor", p.wall, p.size);
  for (const f of best.fails) fail(f.item, f.reason);
  Object.assign(anchors, best.anchors);

  // overlays (panelling, overhead cabinets, loft, headboard) sit on their anchor item
  for (const item of items.filter((i) => i.place === "overlay")) {
    const size = sizeOf(item, tier);
    const anchor = item.anchor ? anchors[item.anchor] : undefined;
    if (!size) continue;
    if (!anchor) {
      fail(item, "The item it sits on could not be placed.");
      continue;
    }
    const len = size[0];
    if (
      anchor.rects.length === 1 &&
      anchor.wall !== undefined &&
      anchor.pos !== undefined
    ) {
      const L = wallLen(room, anchor.wall);
      const eff = Math.min(len, L);
      const pos = Math.min(
        Math.max(anchor.pos + (anchor.len - eff) / 2, 0),
        L - eff,
      );
      add(
        item,
        rectOn(room, anchor.wall, pos, eff, item.depth),
        "overlay",
        anchor.wall,
      );
    } else {
      const total = anchor.rects.reduce(
        (s, r) => s + (isHoriz(r) ? r.w : r.h),
        0,
      );
      const strips = trimRuns(anchor.rects, Math.max(0, total - len)).map((r) =>
        onWall(room, r, item.depth),
      );
      strips.forEach((r, i) =>
        add(
          item,
          r,
          "overlay",
          undefined,
          i === 0 ? fmtSize(item.tiers[tier]) : "L-run",
        ),
      );
    }
  }

  // number units in catalogue order
  const idx = (id: string) => ITEMS.findIndex((i) => i.id === id);
  units.sort((u, v) => idx(u.itemId) - idx(v.itemId));
  // numbers follow the plan from the top-left corner, row by row (top to bottom, then left to right),
  // so the numbers on the plan read in order; an overlay (such as wall panelling) comes right after the unit it sits on
  const place = new Map<string, [number, number, number]>();
  for (const u of units) {
    if (u.kind !== "floor") continue;
    const k: [number, number, number] = [Math.round(u.y), u.x, 0];
    const old = place.get(u.itemId);
    if (!old || k[0] < old[0] || (k[0] === old[0] && k[1] < old[1]))
      place.set(u.itemId, k);
  }
  for (const u of units) {
    if (u.kind === "floor" || place.has(u.itemId)) continue;
    const at = u.anchor ? place.get(u.anchor) : undefined;
    place.set(u.itemId, at ? [at[0], at[1], 1] : [1e9, 0, 1]);
  }
  const numbering = [...new Set(units.map((u) => u.itemId))].sort((a, b) => {
    const p = place.get(a)!;
    const q = place.get(b)!;
    return p[0] - q[0] || p[1] - q[1] || p[2] - q[2] || idx(a) - idx(b);
  });
  for (const u of units) u.n = numbering.indexOf(u.itemId) + 1;

  for (const u of units.filter((x) => x.kind === "floor")) {
    const item = ITEMS.find((i) => i.id === u.itemId);
    if (
      item &&
      !notes.some((t) => t.startsWith(item.name + ":")) &&
      item.depth > 0
    ) {
      notes.push(
        `${item.name}: depth ${item.depth}' is assumed (the package PDF gives only width and height).`,
      );
    }
    if (item?.note && !notes.includes(item.note)) notes.push(item.note);
  }

  if (vastuUsed) notes.push(...vastuNotes(room, vastuUsed, units));

  const checks: Check[] = [
    ...geometryChecks(room, units),
    {
      label: "Every package item is placed or listed",
      ok:
        expected ===
        units.filter((u) => u.size !== "L-run").length +
          unplaced.length +
          listed.length,
      detail: unplaced.length
        ? `${unplaced.length} item(s) need layout confirmation on site`
        : undefined,
    },
  ];

  return { room, units, unplaced, listed, checks, notes };
}

/** Plain notes on how the main units sit against Vastu, so a person can see where it was met and where the room did not allow it. */
function vastuNotes(room: Room, vastu: Vastu, units: PlacedUnit[]): string[] {
  const out: string[] = [];
  const done = new Set<string>();
  for (const u of units) {
    if (u.kind !== "floor" || done.has(u.itemId)) continue;
    const item = ITEMS.find((i) => i.id === u.itemId);
    const r = item && vastuRule(item);
    if (!item || !r || item.place === "tall" || /shoe|study/i.test(item.name))
      continue;
    done.add(u.itemId);
    const walls = units
      .filter((x) => x.kind === "floor" && x.itemId === u.itemId)
      .map((x) => rectWall(room, x));
    const score = (w: Wall) => r.rule[compassOf(vastu.north, w)];
    const best = walls.reduce((a, w) => (score(w) > score(a) ? w : a));
    const dir = COMPASS_NAME[compassOf(vastu.north, best)];
    out.push(
      score(best) >= 1
        ? `Vastu: ${r.label} on the ${dir} wall (preferred).`
        : `Vastu: ${r.label} is on the ${dir} wall; a better wall did not fit here.`,
    );
  }
  return out;
}

/** The wall a unit stands closest to. */
function rectWall(room: Room, u: Rect): Wall {
  const dist: Record<Wall, number> = {
    N: u.y,
    S: room.l - (u.y + u.h),
    W: u.x,
    E: room.w - (u.x + u.w),
  };
  return (Object.keys(dist) as Wall[]).sort((a, b) => dist[a] - dist[b])[0];
}

/** The five geometric checks, used for automatic and hand-edited layouts alike. */
export function geometryChecks(room: Room, units: PlacedUnit[]): Check[] {
  const door = doorZones(room);
  const windows = room.windows.map((_, i) => windowRect(room, i));
  const floor = units.filter((u) => u.kind === "floor");
  return [
    {
      label: "Everything is inside the room",
      ok: units.every((u) => insideRoom(u, room)),
    },
    {
      label: "No two units overlap",
      ok: floor.every((u, i) =>
        floor.every((v, j) => i === j || !overlaps(u, v)),
      ),
    },
    {
      label: "Every door and the 3' clear square in front of it is free",
      ok: floor.every((u) => !door.some((d) => overlaps(u, d))),
    },
    {
      label: "3' walkway kept between units that face each other",
      ok: floor.every((u) =>
        floor.every(
          (v) =>
            facingGap(u, v) === null ||
            (facingGap(u, v) as number) >= CLEAR - EPS,
        ),
      ),
    },
    {
      label: "Tall units are not in front of windows",
      ok: units.every(
        (u) =>
          ITEMS.find((i) => i.id === u.itemId)?.place !== "tall" ||
          !windows.some((w) => overlaps(u, w)),
      ),
    },
  ];
}

/** Indexes of floor units that break a rule, so the editor can outline them in red. */
export function badUnits(room: Room, units: PlacedUnit[]): Set<number> {
  const door = doorZones(room);
  const windows = room.windows.map((_, i) => windowRect(room, i));
  const bad = new Set<number>();
  units.forEach((u, i) => {
    if (u.kind !== "floor") return;
    const it = ITEMS.find((x) => x.id === u.itemId);
    const clash = units.some(
      (v, j) =>
        j !== i &&
        v.kind === "floor" &&
        (overlaps(u, v) || (facingGap(u, v) ?? CLEAR) < CLEAR - EPS),
    );
    if (
      !insideRoom(u, room) ||
      door.some((d) => overlaps(u, d)) ||
      clash ||
      (it?.place === "tall" && windows.some((w) => overlaps(u, w)))
    )
      bad.add(i);
  });
  return bad;
}

/** Nearest free spot for a w x h unit (either way round), scanning the room in 0.5' steps; null if none. */
export function findSpot(
  room: Room,
  units: PlacedUnit[],
  w: number,
  h: number,
): Rect | null {
  const door = doorZones(room);
  const floor = units.filter((u) => u.kind === "floor");
  for (const [rw, rh] of [
    [w, h],
    [h, w],
  ]) {
    for (let y = 0; y + rh <= room.l + EPS; y += 0.5) {
      for (let x = 0; x + rw <= room.w + EPS; x += 0.5) {
        const r = { x, y, w: rw, h: rh };
        if (
          !door.some((d) => overlaps(r, d)) &&
          floor.every((f) => !overlaps(r, f) && walkOK(r, [f]))
        )
          return r;
      }
    }
  }
  return null;
}

/** Thin strip on the wall nearest to a unit, used to re-attach panelling, headboards and similar. */
export function stripFor(
  room: Room,
  u: Rect,
  width: number,
  thick: number,
): Rect {
  const dist: Record<Wall, number> = {
    N: u.y,
    S: room.l - (u.y + u.h),
    W: u.x,
    E: room.w - (u.x + u.w),
  };
  const wall = (Object.keys(dist) as Wall[]).sort(
    (a, b) => dist[a] - dist[b],
  )[0];
  const L = wallLen(room, wall);
  const len = Math.min(width, L);
  const centre = wall === "N" || wall === "S" ? u.x + u.w / 2 : u.y + u.h / 2;
  return rectOn(
    room,
    wall,
    Math.min(Math.max(centre - len / 2, 0), L - len),
    len,
    thick,
  );
}

/** Changes to the room or package make a saved hand edit stale. */
export const layoutKey = (room: Room, tier: TierId, vastu?: Vastu) =>
  JSON.stringify([
    tier,
    room.type,
    room.w,
    room.l,
    room.door,
    room.noDoor ?? false,
    room.doors ?? [],
    room.windows,
    room.open ?? [],
    ...(vastu?.on ? [vastu.north] : []),
  ]);

export function planQuote(
  q: Pick<Quote, "rooms" | "tier" | "manual" | "vastu">,
): RoomResult[] {
  const results = q.rooms.map((r) => {
    const auto = placeRoom(r, q.tier, q.vastu);
    const m = q.manual?.[r.id];
    if (!m || m.key !== layoutKey(r, q.tier, q.vastu)) return auto;
    return {
      ...auto,
      units: m.units,
      unplaced: m.unplaced,
      edited: true,
      checks: geometryChecks(r, m.units),
    };
  });
  // one numbering for the whole plan: each room carries on from the one before
  let offset = 0;
  return results.map((res) => {
    // a room's own numbers (a saved manual layout may hold plan-wide ones) become 1, 2, 3 first
    const own = [...new Set(res.units.map((u) => u.n))].sort((a, b) => a - b);
    const base = offset;
    offset += own.length;
    return {
      ...res,
      units: res.units.map((u) => ({ ...u, n: own.indexOf(u.n) + 1 + base })),
    };
  });
}

export function roomsTotalChecks(results: RoomResult[]) {
  const all = results.flatMap((r) => r.checks);
  return { passed: all.filter((c) => c.ok).length, total: all.length };
}

/** The numbered units of one room, one row per number, as shown beside the room plan. */
export function legend(r: {
  units: { n: number; name: string; size: string; extra?: boolean }[];
}) {
  const seen = new Set<number>();
  const out: { n: number; name: string; size: string }[] = [];
  for (const u of r.units) {
    if (seen.has(u.n) || u.size === "L-run") continue;
    seen.add(u.n);
    out.push({
      n: u.n,
      name: u.name + (u.extra ? " (extra)" : ""),
      size: u.size,
    });
  }
  return out.sort((a, b) => a.n - b.n);
}
