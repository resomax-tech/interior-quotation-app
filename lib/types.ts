export type TierId = "gold" | "diamond" | "platinum";
export type Wall = "N" | "E" | "S" | "W";
export type RoomType =
  | "living"
  | "dining"
  | "kitchen"
  | "master"
  | "children"
  | "guest"
  | "pooja"
  | "entrance"
  | "utility";

/** Position along a wall, in feet from the wall's start (N,S: from left. E,W: from top). */
export interface Opening {
  wall: Wall;
  offset: number;
  width: number;
  /** doors only: hinge at the far end of the opening instead of the near end */
  flip?: boolean;
  /** doors only: the door swings out of the room instead of into it */
  out?: boolean;
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  /** interior clear width (N/S walls) in feet */
  w: number;
  /** interior clear length (E/W walls) in feet */
  l: number;
  door: Opening;
  /** true when the room has no door because it is open to the next room; the main door above then only keeps the layout oriented */
  noDoor?: boolean;
  /** any further doors of the room (the main door above is the one the layout is arranged around) */
  doors?: Opening[];
  windows: Opening[];
  /** set when the room was read by AI and still needs a person to check it */
  flag?: string;
  /** walls that are not walls at all because the room is open to the next space (open-plan dining and living) */
  open?: Wall[];
  /** where the room sits on the uploaded plan picture, as fractions (0 to 1) of its width and height */
  box?: { x: number; y: number; w: number; h: number };
}

export interface Extra {
  id: string;
  label: string;
  amount: number;
}

export interface ClientInfo {
  name: string;
  phone: string;
  email: string;
  project: string;
  address: string;
  flat: string;
}

/** Vastu preferences for unit placement: when on, `north` is the page wall (N = top of the plan) that faces true North. */
export interface Vastu {
  on: boolean;
  north: Wall;
}

export interface Quote {
  ref: string;
  rev: string;
  date: string;
  client: ClientInfo;
  tier: TierId;
  price: number;
  extras: Extra[];
  discount: number;
  gstPct: number;
  rooms: Room[];
  vastu?: Vastu;
  /** reference floor plan image: a link to the uploaded picture, or a small data URL */
  plan?: string;
  terms: string;
  /** hand-edited layouts, by room id */
  manual?: Record<string, ManualLayout>;
  /** issued revisions, oldest first; `rev` above is the working copy */
  revisions?: Revision[];
  /** show the client the revisions (letter, notes and changes) on the quotation, PDF and messages; hidden unless true */
  showHistory?: boolean;
  /** every time the quotation was sent to the client: who, when, and how */
  shares?: Share[];
  /** set once the quote is saved on the server: its id there, and the version this copy was based on */
  cloudId?: string;
  version?: number;
}

/** A quote as it was when issued (no plan image or history, to keep storage small). */
export type Snap = Omit<
  Quote,
  "revisions" | "showHistory" | "shares" | "plan" | "cloudId" | "version"
>;

export interface Share {
  by: string;
  at: string;
  how: "phone" | "whatsapp-web" | "download";
}

export interface Revision {
  rev: string;
  date: string;
  note: string;
  snapshot: Snap;
}

export interface ManualLayout {
  key: string;
  units: PlacedUnit[];
  unplaced: Unplaced[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type UnitKind = "floor" | "overlay";

export interface PlacedUnit extends Rect {
  n: number;
  itemId: string;
  name: string;
  /** size as quoted, e.g. 7' x 9' */
  size: string;
  kind: UnitKind;
  wall?: Wall;
  /** for overlays: id of the item this sits on */
  anchor?: string;
  /** added by hand: not part of the package for this room, so not covered by the package price */
  extra?: boolean;
}

export interface Unplaced {
  itemId: string;
  name: string;
  size: string;
  reason: string;
}

export interface Check {
  label: string;
  ok: boolean;
  detail?: string;
}

export interface RoomResult {
  room: Room;
  units: PlacedUnit[];
  unplaced: Unplaced[];
  /** items included but not drawn (no size or not a unit) */
  listed: { name: string; size: string }[];
  checks: Check[];
  notes: string[];
  edited?: boolean;
}
