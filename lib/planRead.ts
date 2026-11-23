import { z } from "zod";
import { ROOM_TYPES } from "./catalog";
import { uid } from "./samples";
import type { Opening, Room, RoomType, Wall } from "./types";

const WallZ = z.enum(["N", "E", "S", "W"]);
const OpeningZ = z.object({
  wall: WallZ,
  offset_ft: z.number(),
  width_ft: z.number(),
});

/** What the model returns for one room. Kept simple so the response is easy to constrain. */
export const RoomReadZ = z.object({
  name: z.string(),
  type: z.enum(ROOM_TYPES as [RoomType, ...RoomType[]]),
  width_ft: z.number(),
  length_ft: z.number(),
  size_source: z.enum(["printed", "estimated"]),
  door: OpeningZ,
  windows: z.array(OpeningZ),
  confidence: z.enum(["high", "medium", "low"]),
  note: z.string(),
  box: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
  open_walls: z.array(WallZ),
});

export const PlanReadZ = z.object({
  rooms: z.array(RoomReadZ),
  warnings: z.array(z.string()),
  /** the side of the page the north arrow points to; "unknown" when the plan has no north arrow */
  north_wall: z.enum(["N", "E", "S", "W", "unknown"]).optional(),
});

export type PlanRead = z.infer<typeof PlanReadZ>;

export const PLAN_PROMPT = `You are reading a 2D interior floor plan for an interior-design company that fits modular furniture units into rooms.

Return every enclosed room that would receive units: living area, dining area, kitchen, master bedroom, children's bedroom, guest bedroom, pooja room, entrance or foyer, utility. Skip bathrooms, toilets, balconies, passages, stairs, shafts and terraces.

For each room:
- width_ft is the left-to-right extent and length_ft the top-to-bottom extent, as the room appears on the page, in feet of clear interior size. Use the dimensions printed on the plan. Convert metres, millimetres and feet-inches to decimal feet. If a room has no printed size, estimate it from the scale or from neighbouring printed sizes and set size_source to "estimated". Never invent a precise number you cannot see.
- Walls are named as seen on the page: N is the top wall, S the bottom, W the left, E the right. This holds even if the plan is rotated or the north arrow points elsewhere.
- door: the main entry door of that room. offset_ft is the distance in feet from the wall's start to the door's start: for N and S walls measure from the left corner, for E and W walls from the top corner. width_ft is usually 3. If a room has several doors, return the one a person enters through.
- windows: every window or glazed opening in that room, same convention. Leave the list empty if there are none. A window is drawn as a thin double or triple line set into a wall, or a glazed strip. Do not miss them: after you have the list of rooms, go through each room one wall at a time (N, E, S, W) and ask "is there a window symbol on this wall?". Outer walls of the flat nearly always have windows; walls shared with another room or a bathroom seldom do. A room with no window at all is rare, so look again before returning an empty list.
- Doors: a door is a gap in a wall with a quarter-circle swing arc. The wall it sits on is the wall where the gap is, not the wall the arc sweeps toward. Open-plan areas (living, dining, kitchen with no door) still need a best-guess opening wall; say so in note.
- Names and types: keep the name printed on the plan ("Bedroom 1", "Dining"). Give type master only when the plan says master, M.bed or similar, type guest only when it says guest, and type children for any other bedroom, including bedrooms that are only numbered ("Bedroom 1", "Bed room 2", "BR-3") or unnamed. The app works out the final bedroom types from the printed names and sizes, so never guess a type from the position of the room. Do not rename rooms.
- offset_ft: estimate where along the wall the opening starts by its position as a fraction of that wall's length in the picture, multiplied by the wall's length in feet.
- confidence: "high" when the size is printed and the door and windows are clear, "medium" when something is partly estimated, "low" when you are unsure about the room itself.
- note: one short sentence on anything a person should double-check, or an empty string.
- open_walls: the sides of this room that have NO wall because it runs straight into the next space (typical of an open-plan dining and living area, or a kitchen open to the dining). Use the same N, E, S, W names. An ordinary room closed by walls returns an empty list. Do not list a side just because it has a door.
- box: where the room's inner floor sits on the image, as fractions of the whole image: x and y of its top-left corner, then w and h, all between 0 and 1 (x=0 is the image's left edge, y=0 its top edge). Follow the inside faces of the walls, excluding the thick wall lines. For open-plan areas with no wall between, split the open space sensibly using the printed labels and sizes.

- north_wall: find the north arrow or compass on the plan. Return the side of the page it points toward (N = top, E = right, S = bottom, W = left; if it points diagonally, choose the nearest side). Return "unknown" if there is no north arrow or compass; never guess.

Do not add rooms that are not on the plan. If part of the plan is unreadable, return fewer rooms and say why in warnings. Add a warning if the plan has no printed dimensions at all.`;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi);
const wallLenOf = (w: Wall, width: number, length: number) =>
  w === "N" || w === "S" ? width : length;

function fixOpening(
  o: { wall: Wall; offset_ft: number; width_ft: number },
  width: number,
  length: number,
  minW: number,
  maxW: number,
): Opening {
  const L = wallLenOf(o.wall, width, length);
  const w = clamp(
    Number.isFinite(o.width_ft) ? o.width_ft : 3,
    minW,
    Math.min(maxW, L),
  );
  const offset = clamp(
    Number.isFinite(o.offset_ft) ? o.offset_ft : 0,
    0,
    Math.max(0, L - w),
  );
  return {
    wall: o.wall,
    offset: Math.round(offset * 2) / 2,
    width: Math.round(w * 2) / 2,
  };
}

/** Keep a room's position on the picture only when it is a sensible rectangle inside the image. */
function cleanBox(b?: {
  x: number;
  y: number;
  w: number;
  h: number;
}): Room["box"] {
  if (!b || ![b.x, b.y, b.w, b.h].every(Number.isFinite)) return undefined;
  const x = clamp(b.x, 0, 1);
  const y = clamp(b.y, 0, 1);
  const w = Math.min(b.w, 1 - x);
  const h = Math.min(b.h, 1 - y);
  if (w < 0.03 || h < 0.03) return undefined;
  return { x, y, w, h };
}

/**
 * Rooms stacked in one column with the same printed width are the same width on the drawing,
 * so give them one shared left edge and width (the middle value of the group).
 */
export function alignColumns(rooms: Room[]): Room[] {
  const done = new Set<string>();
  const out = new Map<string, NonNullable<Room["box"]>>();
  const mid = (a: number[]) =>
    [...a].sort((m, n) => m - n)[Math.floor(a.length / 2)];
  for (const r of rooms) {
    if (!r.box || done.has(r.id)) continue;
    const group = rooms.filter(
      (o) =>
        o.box &&
        !done.has(o.id) &&
        Math.abs(o.w - r.w) <= 0.5 &&
        Math.abs(o.box.x - r.box!.x) <= 0.04,
    );
    group.forEach((g) => done.add(g.id));
    if (group.length < 2) continue;
    const x = mid(group.map((g) => g.box!.x));
    const w = mid(group.map((g) => g.box!.w));
    group.forEach((g) =>
      out.set(g.id, { ...g.box!, x, w: Math.min(w, 1 - x) }),
    );
  }
  return rooms.map((r) => (out.has(r.id) ? { ...r, box: out.get(r.id) } : r));
}

const BEDROOMS: RoomType[] = ["master", "children", "guest"];
const NAME_KIND: [RegExp, RoomType][] = [
  [/master|m\.?\s*bed|\bmbr\b|primary|parents?/i, "master"],
  [/guest|visitor/i, "guest"],
  [/kid|child|son\b|daughter|nursery|study|teen/i, "children"],
];

/**
 * Settles master, children and guest for the bedrooms of one plan.
 * 1. A name printed on the plan decides: "Master", "M.Bed" is master; "Guest" is guest; "Kids", "Children" is children.
 * 2. Bedrooms with only a number or no name ("Bedroom 1", "Bed 2", "BR3") are decided by size:
 *    if no room is named master, the largest becomes master (a tie goes to the lowest number, then to the first on the plan);
 *    if none is named guest and two or more remain, the smallest becomes guest; the rest are children.
 * Rooms decided by size are marked for a person to check.
 */
export function assignBedroomTypes(rooms: Room[]): Room[] {
  const beds = rooms.filter((r) => BEDROOMS.includes(r.type));
  const named = new Map<string, RoomType>();
  for (const r of beds) {
    const hit = NAME_KIND.find(([re]) => re.test(r.name));
    if (hit) named.set(r.id, hit[1]);
  }
  const open = beds.filter((r) => !named.has(r.id));
  const num = (r: Room) => Number(/(\d+)/.exec(r.name)?.[1] ?? 1e9);
  // largest first; a tie goes to the lower number, then to the earlier room
  const bySize = [...open].sort(
    (a, b) =>
      b.w * b.l - a.w * a.l ||
      num(a) - num(b) ||
      beds.indexOf(a) - beds.indexOf(b),
  );
  const decided = new Map<string, RoomType>();
  let pool = bySize;
  if (![...named.values()].includes("master") && pool.length > 0) {
    decided.set(pool[0].id, "master");
    pool = pool.slice(1);
  }
  if (![...named.values()].includes("guest") && pool.length >= 2) {
    decided.set(pool[pool.length - 1].id, "guest");
    pool = pool.slice(0, -1);
  }
  for (const r of pool) decided.set(r.id, "children");

  return rooms.map((r) => {
    if (!BEDROOMS.includes(r.type)) return r;
    const kind = named.get(r.id) ?? decided.get(r.id) ?? r.type;
    if (named.has(r.id)) return { ...r, type: kind };
    const label = {
      master: "master bedroom",
      children: "children's bedroom",
      guest: "guest bedroom",
    }[kind as "master" | "children" | "guest"];
    const why = `Set to ${label} from its size: the plan gives no bedroom type. Change it if the plan or the client says otherwise.`;
    return { ...r, type: kind, flag: r.flag ? `${r.flag} ${why}` : why };
  });
}

/** Turn the model's answer into rooms the app can use: sane sizes, openings inside their walls, and a flag where a person must check. */
export function toRooms(read: PlanRead): { rooms: Room[]; dropped: string[] } {
  const rooms: Room[] = [];
  const dropped: string[] = [];
  for (const r of read.rooms) {
    if (
      !Number.isFinite(r.width_ft) ||
      !Number.isFinite(r.length_ft) ||
      r.width_ft < 3 ||
      r.length_ft < 3 ||
      r.width_ft > 60 ||
      r.length_ft > 60
    ) {
      dropped.push(
        `${r.name}: size ${r.width_ft} x ${r.length_ft} ft is not usable`,
      );
      continue;
    }
    const w = Math.round(r.width_ft * 2) / 2;
    const l = Math.round(r.length_ft * 2) / 2;
    const flags: string[] = [];
    if (r.size_source === "estimated")
      flags.push("size estimated from the drawing");
    if (r.confidence === "low") flags.push("low confidence");
    else if (r.confidence === "medium") flags.push("check door and windows");
    if (r.note.trim()) flags.push(r.note.trim());
    rooms.push({
      id: uid(),
      name: r.name.trim() || "Room",
      type: r.type,
      w,
      l,
      box: cleanBox(r.box),
      open: r.open_walls.length ? Array.from(new Set(r.open_walls)) : undefined,
      door: fixOpening(r.door, w, l, 2.5, 4),
      windows: r.windows.map((x) => fixOpening(x, w, l, 1, 12)),
      // AI-read rooms always need one look from a person before a quotation goes out
      flag: flags.length
        ? `AI read this room: ${flags.join("; ")}.`
        : "AI read this room: please confirm size, door and windows.",
    });
  }
  return { rooms: assignBedroomTypes(alignColumns(rooms)), dropped };
}

/** The page side that faces North, or null when the plan does not show it. */
export const northOf = (read: PlanRead): Wall | null =>
  read.north_wall && read.north_wall !== "unknown" ? read.north_wall : null;
