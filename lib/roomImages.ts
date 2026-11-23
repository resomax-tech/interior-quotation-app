import { ITEMS, hasVal } from "./catalog";
import type { RoomType, TierId } from "./types";

/**
 * The interior pictures from the package PDF, one set for each kind of room, in public/rooms.
 * The main picture has pointers like the PDF: a dot on the unit, a line out to its label.
 * `x` and `y` are where the dot is on the picture (0 to 1 from the left and top).
 * `side` is the side the label is on. `drop` lengthens a line so labels on the same side do not overlap.
 * `item` is the catalogue item the pointer is for; a pointer shows only when the package includes that item.
 */
export interface Pointer {
  label: string;
  item: string;
  x: number;
  y: number;
  side: "left" | "right" | "top" | "bottom";
  drop?: number;
}

export interface RoomPictures {
  main: string;
  pointers: Pointer[];
  /** more pictures shown smaller, without pointers */
  more: string[];
}

/** Height divided by width of each main picture, so the page layout can size it to the space left. */
export const MAIN_RATIO: Record<string, number> = {
  living: 1,
  dining: 1.021,
  kitchen: 0.75,
  master: 0.571,
  children: 0.504,
  guest: 0.575,
  pooja: 0.649,
  entrance: 0.648,
  utility: 0.648,
  common: 0.647,
};

const R = (name: string, n: number) => `/rooms/${name}-${n}.jpg`;

export const ROOM_PICTURES: Partial<Record<RoomType | "common", RoomPictures>> =
  {
    living: {
      main: R("living", 1),
      pointers: [
        {
          label: "TV Wall Paneling",
          item: "tv-panel",
          x: 0.823,
          y: 0.199,
          side: "right",
        },
        { label: "TV Unit", item: "tv", x: 0.733, y: 0.653, side: "right" },
      ],
      more: [R("living", 2), R("living", 3)],
    },
    dining: {
      main: R("dining", 1),
      pointers: [
        {
          label: "Vanity Counter",
          item: "vanity",
          x: 0.172,
          y: 0.666,
          side: "left",
        },
        {
          label: "Crockery",
          item: "crockery",
          x: 0.55,
          y: 0.814,
          side: "left",
        },
      ],
      more: [R("dining", 2), R("dining", 3), R("dining", 4)],
    },
    kitchen: {
      main: R("kitchen", 1),
      pointers: [
        {
          label: "Tall Unit",
          item: "k-tall",
          x: 0.044,
          y: 0.216,
          side: "left",
        },
        {
          label: "Dado Tiles",
          item: "k-dado",
          x: 0.198,
          y: 0.516,
          side: "left",
        },
        {
          label: "Wicker Basket Organiser",
          item: "k-wicker",
          x: 0.187,
          y: 0.767,
          side: "left",
        },
        { label: "Loft", item: "k-loft", x: 0.657, y: 0.158, side: "right" },
        {
          label: "Overhead",
          item: "k-over",
          x: 0.706,
          y: 0.377,
          side: "right",
        },
        {
          label: "Breakfast Counter",
          item: "k-break",
          x: 0.743,
          y: 0.556,
          side: "right",
        },
        {
          label: "Base Counter",
          item: "k-base",
          x: 0.612,
          y: 0.77,
          side: "right",
        },
      ],
      more: [],
    },
    master: {
      main: R("master", 1),
      pointers: [
        { label: "Wardrobe", item: "m-ward", x: 0.446, y: 0.298, side: "top" },
        { label: "TV Unit", item: "m-tv", x: 0.174, y: 0.746, side: "bottom" },
        { label: "Bed", item: "m-bed", x: 0.413, y: 0.898, side: "bottom" },
        {
          label: "Dressing Unit",
          item: "m-dress",
          x: 0.604,
          y: 0.666,
          side: "bottom",
        },
        {
          label: "Bed Headboard",
          item: "m-head",
          x: 0.741,
          y: 0.618,
          side: "bottom",
          drop: 1,
        },
        {
          label: "Bed Side Tables",
          item: "m-side",
          x: 0.85,
          y: 0.946,
          side: "bottom",
        },
      ],
      more: [],
    },
    children: {
      main: R("children", 1),
      pointers: [
        {
          label: "Wardrobe",
          item: "c-ward",
          x: 0.177,
          y: 0.351,
          side: "bottom",
        },
        {
          label: "Study Table",
          item: "c-study",
          x: 0.473,
          y: 0.633,
          side: "bottom",
        },
        {
          label: "Window Seating Arrangement",
          item: "c-seat",
          x: 0.725,
          y: 0.7,
          side: "bottom",
        },
      ],
      more: [R("children", 2), R("children", 3)],
    },
    guest: {
      main: R("guest", 1),
      pointers: [
        {
          label: "Wardrobe",
          item: "g-ward",
          x: 0.322,
          y: 0.387,
          side: "bottom",
        },
        {
          label: "Window Seating Arrangement",
          item: "g-seat",
          x: 0.662,
          y: 0.753,
          side: "bottom",
        },
        {
          label: "TV Console",
          item: "g-tv",
          x: 0.929,
          y: 0.751,
          side: "bottom",
        },
      ],
      more: [R("guest", 2), R("guest", 3)],
    },
    pooja: { main: R("pooja", 1), pointers: [], more: [] },
    entrance: {
      main: R("entrance", 1),
      pointers: [],
      more: [R("entrance", 2)],
    },
    utility: {
      main: R("utility", 1),
      pointers: [
        {
          label: "Utility Storage",
          item: "utility",
          x: 0.25,
          y: 0.62,
          side: "left",
        },
      ],
      more: [],
    },
    common: {
      main: R("common", 1),
      pointers: [],
      more: [
        R("common", 2),
        R("common", 3),
        R("common", 4),
        R("common", 5),
        R("common", 6),
      ],
    },
  };

/** What a room's picture needs on the page: the pointers the package includes, the space for their labels, and the picture's shape. */
export function photoSpec(type: RoomType | "common", tier: TierId) {
  const set = ROOM_PICTURES[type];
  if (!set) return null;
  const pointers = set.pointers.filter((p) => {
    const it = ITEMS.find((i) => i.id === p.item);
    return it && hasVal(it.tiers[tier]);
  });
  const on = (side: Pointer["side"]) => pointers.some((p) => p.side === side);
  const maxDrop = Math.max(0, ...pointers.map((p) => p.drop ?? 0));
  // room around the picture for the labels, as a share of the outer width
  const pad = {
    left: on("left") ? 17 : 0,
    right: on("right") ? 17 : 0,
    top: on("top") ? 9 : 0,
    bottom: on("bottom") ? 11 + maxDrop * 6 : 0,
  };
  return {
    set,
    pointers,
    pad,
    ratio: MAIN_RATIO[type] ?? 0.7,
    extras: set.more.length > 0,
  };
}

/** Width of the picture in mm that is allowed on an A4 page with 11 mm side margins, and the smallest one worth showing. */
export const PIC_MIN_MM = 60;
export const picMaxMm = (padLeftRight: number) =>
  186 * (1 - padLeftRight / 100);

/** The usual largest picture: bigger only when a page would otherwise have blank space under the pictures. */
export const PIC_USUAL_MAX_MM = 165;

/** Height of the row of extra pictures: 28 mm, up to 60 mm when the page has room to spare. */
export const EXTRA_MM = 28;
export const EXTRA_MAX_MM = 60;

/** Height in mm of a room's whole picture block (labels, extra pictures, note) for a main picture of the given width. */
export function photoBlockMm(
  spec: NonNullable<ReturnType<typeof photoSpec>>,
  picMm: number,
  extraMm = EXTRA_MM,
) {
  const padH = (spec.pad.left + spec.pad.right) / 100;
  const padV = (spec.pad.top + spec.pad.bottom) / 100;
  return (
    picMm * (spec.ratio + padV / (1 - padH)) + (spec.extras ? extraMm : 0) + 16
  );
}
