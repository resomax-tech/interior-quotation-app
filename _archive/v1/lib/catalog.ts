/**
 * Itivas package catalogue — transcribed from "Package Details.pdf".
 * This is the single source of truth for what each package includes.
 *
 * Sizes are as printed in the PDF (width × height as seen on the wall).
 * Items marked with `note` contain something in the PDF that looks like a typo
 * and must be confirmed with Itivas.
 */

export type TierKey = "gold" | "diamond" | "platinum";

/**
 * false          → not included
 * true           → included, no size quoted
 * [a, b]         → included, quoted size a' × b'
 * "1250 Sq.Ft"   → included, quoted as text
 */
export type TierValue = false | true | readonly [number, number] | string;

/**
 * floor → solid block on the floor plan
 * over  → overhead cabinet (drawn dashed above its anchor)
 * loft  → loft (drawn dashed above its anchor)
 * panel → thin wall panelling strip
 * scope → listed in the quotation only, nothing to draw
 */
export type ItemKind = "floor" | "over" | "loft" | "panel" | "scope";

export type RoomTypeKey =
  | "living"
  | "dining"
  | "kitchen"
  | "master"
  | "children"
  | "guest"
  | "common";

export interface CatalogItem {
  key: string;
  room: RoomTypeKey;
  label: string;
  kind: ItemKind;
  /** Plan footprint length along the wall (ft). Defaults to the quoted width. */
  pw?: number;
  /** Plan footprint depth into the room (ft). ASSUMED — the PDF gives no depth. */
  pd?: number;
  /** How many of this item (default 1). */
  qty?: number;
  /** Key of another item in the same room this one sits on or behind. */
  anchor?: string;
  align?: "start" | "center";
  special?: "bed" | "bedside";
  /** Something in the PDF to confirm with Itivas. */
  note?: string;
  tiers: Record<TierKey, TierValue>;
}

export interface PackageInfo {
  key: TierKey;
  name: string;
  /** Price in ₹ Lakhs, for a 3 BHK. */
  price: number;
  tagline: string;
}

export interface RoomTypeInfo {
  key: RoomTypeKey;
  /** Section heading used in the PDF. */
  section: string;
  label: string;
  color: string;
}

export const PACKAGES: PackageInfo[] = [
  {
    key: "gold",
    name: "Gold",
    price: 4.99,
    tagline: "Great choice for rentals or budget friendly starter homes.",
  },
  {
    key: "diamond",
    name: "Diamond",
    price: 7.99,
    tagline: "Ideal option for families needing style, storage, lasting comfort.",
  },
  {
    key: "platinum",
    name: "Platinum",
    price: 11.99,
    tagline: "Best pick for luxury homes seeking top finishes, exclusivity.",
  },
];

export const TIER_KEYS: TierKey[] = ["gold", "diamond", "platinum"];

export const ROOM_TYPES: RoomTypeInfo[] = [
  { key: "living", section: "1. Living Area", label: "Living Area", color: "#2e86de" },
  { key: "dining", section: "2. Dining Area", label: "Dining Area", color: "#e58e26" },
  { key: "kitchen", section: "3. Kitchen", label: "Kitchen", color: "#10ac84" },
  { key: "master", section: "4. Master Bedroom", label: "Master Bedroom", color: "#8e44ad" },
  { key: "children", section: "5. Children's Bedroom", label: "Children's Bedroom", color: "#e84393" },
  { key: "guest", section: "6. Guest Bedroom", label: "Guest Bedroom", color: "#d35400" },
  { key: "common", section: "7. Common Works", label: "Common Works", color: "#576574" },
];

const T = (
  gold: TierValue,
  diamond: TierValue,
  platinum: TierValue,
): Record<TierKey, TierValue> => ({ gold, diamond, platinum });

export const CATALOG: CatalogItem[] = [
  /* 1. LIVING AREA */
  { key: "tv_unit", room: "living", label: "TV Unit", kind: "floor", pd: 1.5, tiers: T([6, 1.5], [6, 1.5], [6, 1.5]) },
  { key: "tv_panel", room: "living", label: "TV Wall Panelling", kind: "panel", pd: 0.4, anchor: "tv_unit", align: "center", tiers: T(false, [6, 7], [6, 7]) },

  /* 2. DINING AREA */
  { key: "crockery", room: "dining", label: "Crockery", kind: "floor", pd: 1.5, tiers: T(false, [6, 7], [6, 7]) },
  { key: "vanity", room: "dining", label: "Vanity Counter", kind: "floor", pd: 1.5, tiers: T([2, 3], [2, 3], [2, 3]) },

  /* 3. KITCHEN */
  { key: "base", room: "kitchen", label: "Base Counter", kind: "floor", pd: 2, tiers: T([10, 3], [10, 3], [10, 3]) },
  { key: "overhead", room: "kitchen", label: "Overhead", kind: "over", pd: 1.25, anchor: "base", align: "start", tiers: T([8, 2], [8, 2], [8, 2]) },
  { key: "loft", room: "kitchen", label: "Loft", kind: "loft", pd: 1, anchor: "base", align: "start", tiers: T([10, 2], [10, 2], [10, 2]) },
  { key: "tall", room: "kitchen", label: "Tall Unit", kind: "floor", pd: 2, tiers: T(false, [2, 7], [2, 7]) },
  { key: "breakfast", room: "kitchen", label: "Breakfast Counter", kind: "floor", pd: 1.5, tiers: T(false, [6, 3], [6, 3]) },
  { key: "microwave", room: "kitchen", label: "Microwave Oven Organizer", kind: "scope", tiers: T(false, true, true) },
  { key: "wicker", room: "kitchen", label: "Wicker Baskets Organizer", kind: "scope", tiers: T(false, true, true) },
  { key: "ktop", room: "kitchen", label: "Kitchen Top Counter", kind: "scope", tiers: T(false, true, true) },
  { key: "dado", room: "kitchen", label: "Kitchen Dado Tiles", kind: "scope", tiers: T(false, true, true) },
  { key: "quartz", room: "kitchen", label: "Kitchen Top Counter (Quartz)", kind: "scope", tiers: T(false, false, true) },
  { key: "acrylic", room: "kitchen", label: "Kitchen All Shutters (Acrylic)", kind: "scope", tiers: T(false, false, true) },
  { key: "laminate", room: "kitchen", label: "Kitchen All Shutters (Laminate)", kind: "scope", tiers: T(true, true, true) },

  /* 4. MASTER BEDROOM */
  { key: "wardrobe", room: "master", label: "Wardrobe", kind: "floor", pd: 2, tiers: T([7, 9], [7, 9], [7, 9]) },
  { key: "bed", room: "master", label: "Bed", kind: "floor", pw: 6, pd: 6.5, special: "bed", tiers: T(false, false, [6, 6.5]) },
  { key: "headboard", room: "master", label: "Bed Headboard", kind: "panel", pd: 0.4, anchor: "bed", align: "center", tiers: T(false, false, [6.5, 3.5]) },
  { key: "bedside", room: "master", label: "Bed Side Tables", kind: "floor", pw: 1.5, pd: 1.5, qty: 2, special: "bedside", tiers: T(false, false, [2, 1.5]) },
  { key: "dressing", room: "master", label: "Dressing", kind: "floor", pd: 1.5, tiers: T([3, 7], [3, 7], [3, 7]) },
  { key: "tv_unit", room: "master", label: "TV Unit", kind: "floor", pd: 1.5, tiers: T(false, false, [5, 1.5]) },

  /* 5. CHILDREN'S BEDROOM */
  {
    key: "wardrobe", room: "children", label: "Wardrobe", kind: "floor", pw: 7, pd: 2,
    tiers: T([7, 9], [2, 1.5], [2, 1.5]),
    note: "The PDF prints 2' × 1.5' for Diamond and Platinum, but 7' × 9' for Gold. Likely a typo.",
  },
  { key: "windowseat", room: "children", label: "Window Seating Arrangement", kind: "floor", pd: 1.5, tiers: T(false, [3, 7], [3, 7]) },
  { key: "study", room: "children", label: "Study Table", kind: "floor", pw: 5, pd: 2, tiers: T(true, [5, 1.5], [5, 1.5]) },

  /* 6. GUEST BEDROOM */
  { key: "wardrobe", room: "guest", label: "Wardrobe", kind: "floor", pd: 2, tiers: T([7, 9], [7, 9], [7, 9]) },
  { key: "windowseat", room: "guest", label: "Window Seating Arrangement", kind: "floor", pd: 1.5, tiers: T(false, [3.5, 2.5], [3.5, 2.5]) },
  { key: "tvconsole", room: "guest", label: "TV Console", kind: "floor", pd: 1.5, tiers: T(false, false, [5, 1.5]) },

  /* 7. COMMON WORKS */
  {
    key: "falseceil", room: "common", label: "False Ceiling", kind: "scope",
    tiers: T([7, 9], "1250 Sq.Ft", "1500 Sq.Ft"),
    note: "The PDF prints 7' × 9' for Gold, while Diamond and Platinum are in Sq.Ft. Likely a typo.",
  },
  { key: "arch", room: "common", label: "Arch Paneling", kind: "panel", pd: 0.4, tiers: T(false, [4, 9], [4, 9]) },
  { key: "shoerack", room: "common", label: "Shoe Rack", kind: "floor", pd: 1, tiers: T(false, [4, 3], [4, 3]) },
  { key: "entrance", room: "common", label: "Entrance Door Paneling", kind: "panel", pd: 0.4, tiers: T(false, false, [9, 4]) },
  { key: "utility", room: "common", label: "Utility Storage", kind: "floor", pd: 2, tiers: T(false, [3, 2], [3, 2]) },
  { key: "electrical", room: "common", label: "Electrical Works", kind: "scope", tiers: T(false, false, true) },
  { key: "ceillights", room: "common", label: "Ceiling Lights", kind: "scope", tiers: T(false, false, true) },
  { key: "profile", room: "common", label: "Profile Lights", kind: "scope", tiers: T(false, false, true) },
  { key: "pooja", room: "common", label: "Pooja Unit", kind: "floor", pd: 1.5, tiers: T([3, 4.8], [3, 7], [3, 7]) },
];

/* ---------- helpers ---------- */

export function isIncluded(value: TierValue): boolean {
  return value !== false;
}

/** "7' × 9'" for sizes, the text itself for text values, "" when no size is quoted. */
export function formatSize(value: TierValue): string {
  if (value === false || value === true) return "";
  if (typeof value === "string") return value;
  return `${value[0]}' × ${value[1]}'`;
}

export function itemsForRoom(room: RoomTypeKey): CatalogItem[] {
  return CATALOG.filter((item) => item.room === room);
}

/** Items included in a package, for one room type. */
export function includedItems(room: RoomTypeKey, tier: TierKey): CatalogItem[] {
  return itemsForRoom(room).filter((item) => isIncluded(item.tiers[tier]));
}

export function countIncluded(tier: TierKey): number {
  return CATALOG.filter((item) => isIncluded(item.tiers[tier])).length;
}

/** "₹4,99,000" from a price in lakhs. */
export function formatRupees(lakhs: number): string {
  return "₹" + Math.round(lakhs * 100000).toLocaleString("en-IN");
}
