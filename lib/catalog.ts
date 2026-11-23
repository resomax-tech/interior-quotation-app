import type { RoomType, TierId } from "./types";

/** false = not included, true = included (no size), [w,h] = size in feet (width x height, wall view), string = text value */
export type Val = false | true | [number, number] | string;
export type Place = "wall" | "tall" | "counter" | "bed" | "bedside" | "seat" | "overlay" | "none";

export interface Item {
  id: string;
  name: string;
  section: string;
  /** room types the item is placed in; "common" for whole-flat works */
  room: RoomType | "common";
  place: Place;
  /** floor depth in feet (not printed in the PDF: assumption) */
  depth: number;
  /** goes along a side of the room that is open to the next space, as a divider (breakfast counter) */
  onOpen?: boolean;
  /** id of the item this one sits on or behind */
  anchor?: string;
  qty?: number;
  tiers: Record<TierId, Val>;
  /** shown on the internal sheet */
  note?: string;
}

export interface Tier {
  id: TierId;
  name: string;
  short: string;
  price: number;
  tagline: string;
}

export const TIERS: Tier[] = [
  { id: "gold", name: "Gold", short: "G", price: 499000, tagline: "Great choice for rentals or budget friendly starter homes." },
  { id: "diamond", name: "Diamond", short: "D", price: 799000, tagline: "Ideal option for families needing style, storage, lasting comfort." },
  { id: "platinum", name: "Platinum", short: "P", price: 1199000, tagline: "Best pick for luxury homes seeking top finishes, exclusivity." },
];

export const tierById = (id: TierId) => TIERS.find((t) => t.id === id)!;

const T = (gold: Val, diamond: Val, platinum: Val): Record<TierId, Val> => ({ gold, diamond, platinum });
const ALL = (v: Val) => T(v, v, v);
const DP = (v: Val) => T(false, v, v);
const P = (v: Val) => T(false, false, v);

export const SECTIONS = [
  "Living Area",
  "Dining Area",
  "Kitchen",
  "Master Bedroom",
  "Children's Bedroom",
  "Guest Bedroom",
  "Common Areas",
];

export const ITEMS: Item[] = [
  // Living
  { id: "tv", name: "TV unit", section: "Living Area", room: "living", place: "wall", depth: 1.5, tiers: ALL([6, 1.5]) },
  { id: "tv-panel", name: "TV wall panelling", section: "Living Area", room: "living", place: "overlay", depth: 0.3, anchor: "tv", tiers: DP([6, 7]) },
  // Dining
  { id: "crockery", name: "Crockery unit (without profile shutters)", section: "Dining Area", room: "dining", place: "tall", depth: 1.5, tiers: DP([6, 7]) },
  { id: "vanity", name: "Wash vanity", section: "Dining Area", room: "dining", place: "wall", depth: 1.5, tiers: ALL([2, 3]) },
  // Kitchen
  { id: "k-base", name: "Base counter", section: "Kitchen", room: "kitchen", place: "counter", depth: 2, tiers: ALL([10, 3]) },
  { id: "k-over", name: "Overhead cabinets (without profile shutters)", section: "Kitchen", room: "kitchen", place: "overlay", depth: 1.25, anchor: "k-base", tiers: ALL([8, 2]) },
  { id: "k-loft", name: "Loft", section: "Kitchen", room: "kitchen", place: "overlay", depth: 1.25, anchor: "k-base", tiers: ALL([10, 2]) },
  { id: "k-tall", name: "Tall unit", section: "Kitchen", room: "kitchen", place: "tall", depth: 2, tiers: DP([2, 7]) },
  { id: "k-break", name: "Breakfast counter", section: "Kitchen", room: "kitchen", place: "wall", depth: 1.5, onOpen: true, tiers: DP([6, 3]) },
  { id: "k-micro", name: "Microwave organiser", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: DP(true) },
  { id: "k-wicker", name: "Wicker organisers", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: DP(true) },
  { id: "k-top", name: "Top counter", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: DP(true) },
  { id: "k-dado", name: "Dado tiles", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: DP(true) },
  { id: "k-quartz", name: "Quartz counter top", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: P(true) },
  { id: "k-acrylic", name: "Acrylic shutters", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: P(true) },
  { id: "k-lam", name: "Laminate shutters", section: "Kitchen", room: "kitchen", place: "none", depth: 0, tiers: ALL(true) },
  // Master
  { id: "m-bed", name: "Bed", section: "Master Bedroom", room: "master", place: "bed", depth: 6.5, tiers: P([6, 6.5]) },
  { id: "m-head", name: "Headboard", section: "Master Bedroom", room: "master", place: "overlay", depth: 0.4, anchor: "m-bed", tiers: P([6.5, 3.5]) },
  { id: "m-side", name: "Bedside table", section: "Master Bedroom", room: "master", place: "bedside", depth: 1.5, qty: 2, tiers: P([2, 1.5]) },
  { id: "m-ward", name: "Wardrobe", section: "Master Bedroom", room: "master", place: "tall", depth: 2, tiers: ALL([7, 9]) },
  { id: "m-dress", name: "Dressing unit", section: "Master Bedroom", room: "master", place: "tall", depth: 1.5, tiers: ALL([3, 7]) },
  { id: "m-tv", name: "TV unit", section: "Master Bedroom", room: "master", place: "wall", depth: 1.5, tiers: P([5, 1.5]) },
  // Children
  {
    id: "c-ward",
    name: "Wardrobe",
    section: "Children's Bedroom",
    room: "children",
    place: "tall",
    depth: 2,
    tiers: ALL([7, 9]),
    note: "The children's bedroom page of the PDF prints 2' x 1.5' for the Diamond and Platinum wardrobe; the summary page prints 7' x 9'. 7' x 9' is used. Confirm with the company.",
  },
  {
    id: "c-seat",
    name: "Window seating",
    section: "Children's Bedroom",
    room: "children",
    place: "seat",
    depth: 1.5,
    tiers: DP([3.5, 2.5]),
    note: "The children's bedroom page of the PDF prints 3' x 7' for window seating; the summary page prints 3.5' x 2.5'. 3.5' x 2.5' is used. Confirm with the company.",
  },
  { id: "c-study", name: "Study table", section: "Children's Bedroom", room: "children", place: "wall", depth: 2, tiers: ALL([3.5, 2.5]) },
  // Guest
  { id: "g-ward", name: "Wardrobe", section: "Guest Bedroom", room: "guest", place: "tall", depth: 2, tiers: ALL([7, 9]) },
  { id: "g-seat", name: "Window seating", section: "Guest Bedroom", room: "guest", place: "seat", depth: 1.5, tiers: DP([3.5, 2.5]) },
  { id: "g-tv", name: "TV console", section: "Guest Bedroom", room: "guest", place: "wall", depth: 1.5, tiers: P([5, 1.5]) },
  // Common
  {
    id: "ceil",
    name: "False ceiling",
    section: "Common Areas",
    room: "common",
    place: "none",
    depth: 0,
    tiers: T("Up to 1000 Sq.Ft", "1250 Sq.Ft", "1500 Sq.Ft"),
    note: "The PDF prints 7' x 9' for the Gold false ceiling next to \"up to 1000 Sq. ft\", which looks like a typo. Shown as up to 1000 Sq.Ft. Confirm with the company.",
  },
  { id: "arch", name: "Arch panelling", section: "Common Areas", room: "common", place: "none", depth: 0, tiers: DP([4, 9]) },
  { id: "shoe", name: "Shoe rack", section: "Common Areas", room: "entrance", place: "wall", depth: 1, tiers: DP([4, 3]) },
  { id: "door-panel", name: "Entrance door panelling", section: "Common Areas", room: "common", place: "none", depth: 0, tiers: P([9, 4]) },
  { id: "utility", name: "Utility storage", section: "Common Areas", room: "utility", place: "wall", depth: 2, tiers: DP([3, 2]) },
  { id: "elec", name: "Electrical work", section: "Common Areas", room: "common", place: "none", depth: 0, tiers: P(true) },
  { id: "c-lights", name: "Ceiling lights", section: "Common Areas", room: "common", place: "none", depth: 0, tiers: P(true) },
  { id: "p-lights", name: "Profile lights", section: "Common Areas", room: "common", place: "none", depth: 0, tiers: P(true) },
  { id: "pooja-g", name: "Pooja unit", section: "Common Areas", room: "pooja", place: "wall", depth: 1.5, tiers: T([3, 4.8], false, false) },
  { id: "pooja", name: "Pooja unit", section: "Common Areas", room: "pooja", place: "wall", depth: 1.5, tiers: DP([3, 7]) },
];

export const ROOM_LABEL: Record<RoomType, string> = {
  living: "Living area",
  dining: "Dining area",
  kitchen: "Kitchen",
  master: "Master bedroom",
  children: "Children's bedroom",
  guest: "Guest bedroom",
  pooja: "Pooja room",
  entrance: "Entrance",
  utility: "Utility",
};

export const ROOM_TYPES = Object.keys(ROOM_LABEL) as RoomType[];

export function fmtSize(v: Val): string {
  if (v === true) return "Included";
  if (v === false) return "Not included";
  if (typeof v === "string") return v;
  return `${v[0]}' x ${v[1]}'`;
}

export const hasVal = (v: Val) => v !== false;

export function itemsFor(room: RoomType | "common", tier: TierId) {
  return ITEMS.filter((i) => i.room === room && hasVal(i.tiers[tier]));
}
