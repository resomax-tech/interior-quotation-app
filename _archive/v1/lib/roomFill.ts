/**
 * Finds the outline of a room from a click inside it, on a picture of a floor plan.
 * Pure functions on a grey-scale picture, so they can be tested without a browser.
 *
 * Idea: dark pixels are walls and lines; everything else is free floor. We measure how
 * far each free pixel is from the nearest dark pixel, then "shrink" the free space by
 * a radius big enough to make doorways too narrow to pass. The blob the click lands in
 * is then (almost) the room; growing its box back by the radius gives the room outline.
 */

export interface GrayImage {
  /** One brightness value (0 black … 255 white) per pixel, row by row. */
  data: ArrayLike<number>;
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Options {
  /** Pixels darker than this count as wall or line. */
  threshold?: number;
  /** Shrink radii to try, smallest first, in picture pixels. */
  radii?: number[];
  /** A room larger than this share of the picture is treated as a leak. */
  maxAreaShare?: number;
  /** A room must fill at least this share of its own bounding box (rooms are mostly boxes). */
  minFill?: number;
  /** Shortest side of a room, as a share of the picture's shorter side. */
  minSideShare?: number;
  /** Longest side divided by shortest side. */
  maxAspect?: number;
}

const DEFAULTS: Required<Options> = {
  threshold: 120,
  radii: [0, 2, 4, 6, 9, 12, 16, 21, 27],
  maxAreaShare: 0.5,
  minFill: 0.72,
  minSideShare: 0.06,
  maxAspect: 6,
};

/** Distance (in pixels, approximately) from each pixel to the nearest wall pixel. */
export function wallDistance(img: GrayImage, threshold: number): Float32Array {
  const { width: w, height: h, data } = img;
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = data[i] < threshold ? 0 : INF;

  // Two-pass chamfer distance (3-4 weights, scaled).
  const A = 1;
  const B = 1.4142;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + A);
      if (y > 0) {
        v = Math.min(v, d[i - w] + A);
        if (x > 0) v = Math.min(v, d[i - w - 1] + B);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + B);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + A);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + A);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + B);
        if (x > 0) v = Math.min(v, d[i + w - 1] + B);
      }
      d[i] = v;
    }
  }
  return d;
}

/** Pixels reachable from the seed through pixels farther than `r` from any wall. */
function flood(dist: Float32Array, w: number, h: number, seed: { x: number; y: number }, r: number) {
  const start = seed.y * w + seed.x;
  if (!(dist[start] > r)) return null;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  stack[top++] = start;
  seen[start] = 1;
  let area = 0;
  let minX = seed.x;
  let maxX = seed.x;
  let minY = seed.y;
  let maxY = seed.y;
  while (top > 0) {
    const i = stack[--top];
    const x = i % w;
    const y = (i - x) / w;
    area++;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    const push = (j: number) => {
      if (!seen[j] && dist[j] > r) {
        seen[j] = 1;
        stack[top++] = j;
      }
    };
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  return { area, minX, maxX, minY, maxY, seen };
}

/**
 * Grows a region back over free floor by `steps` pixels. Undoes the shrinking around
 * furniture, so a table in the middle of the room does not make the room look odd-shaped.
 */
function growOverFloor(dist: Float32Array, w: number, h: number, region: Uint8Array, steps: number) {
  const grown = Uint8Array.from(region);
  let frontier: number[] = [];
  let count = 0;
  for (let i = 0; i < grown.length; i++) {
    if (grown[i]) {
      count++;
      frontier.push(i);
    }
  }
  for (let step = 0; step < steps && frontier.length > 0; step++) {
    const next: number[] = [];
    for (const i of frontier) {
      const x = i % w;
      const nbrs = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < w * (h - 1) ? i + w : -1];
      for (const j of nbrs) {
        if (j >= 0 && !grown[j] && dist[j] > 0) {
          grown[j] = 1;
          count++;
          next.push(j);
        }
      }
    }
    frontier = next;
  }
  return { count, grown };
}

/** First and last index whose count is at least `share` of the largest count. */
function wellFilledRange(counts: Int32Array, share: number): [number, number] {
  let max = 0;
  for (const c of counts) if (c > max) max = c;
  let first = -1;
  let last = -1;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] >= share * max) {
      if (first < 0) first = i;
      last = i;
    }
  }
  return [first, last];
}

/**
 * The room around `seed` (picture pixels), or null when no sensible room is found
 * (clicked on a wall, or the room is not closed and the fill leaks through doorways).
 */
export function findRoomRect(img: GrayImage, seed: { x: number; y: number }, options: Options = {}): Rect | null {
  const o = { ...DEFAULTS, ...options };
  const { width: w, height: h } = img;
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;

  const dist = wallDistance(img, o.threshold);

  // Bigger radii seal wider doorways, so the last radius that still gives a sensible room wins.
  let best: Rect | null = null;
  for (const r of o.radii) {
    const res = flood(dist, w, h, { x: sx, y: sy }, r);
    if (!res) break; // the click is too close to a wall for bigger radii too
    // Floor of the room, including the strip next to the walls and around furniture.
    const { count: floorArea, grown } = growOverFloor(dist, w, h, res.seen, Math.ceil((r + 1) * 1.45));
    if (floorArea > o.maxAreaShare * w * h) continue; // leaked into the rest of the plan

    // The box is where that floor is well filled, so a thin spill through a doorway is ignored.
    const cols = new Int32Array(w);
    const rows = new Int32Array(h);
    for (let i = 0; i < grown.length; i++) {
      if (grown[i]) {
        cols[i % w]++;
        rows[Math.floor(i / w)]++;
      }
    }
    const [cx0, cx1] = wellFilledRange(cols, 0.5);
    const [cy0, cy1] = wellFilledRange(rows, 0.5);
    if (cx0 < 0 || cy0 < 0) continue;
    const x0 = cx0;
    const y0 = cy0;
    const x1 = cx1 + 1;
    const y1 = cy1 + 1;
    if (x1 - x0 < 8 || y1 - y0 < 8) continue;
    if (floorArea / ((x1 - x0) * (y1 - y0)) < o.minFill) continue; // odd shape: probably joined two rooms
    const rw = x1 - x0;
    const rh = y1 - y0;
    // Slivers (a margin strip, a gap between walls) are not rooms.
    if (Math.min(rw, rh) < o.minSideShare * Math.min(w, h)) continue;
    if (Math.max(rw, rh) / Math.min(rw, rh) > o.maxAspect) continue;
    best = { x: x0, y: y0, w: rw, h: rh };
  }
  return best;
}
