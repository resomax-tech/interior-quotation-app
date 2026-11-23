/* ITIVAS package catalogue — transcribed from "Package Details.pdf".
 *
 * tiers.<package> values:
 *   false            -> not included in that package
 *   true             -> included, no size quoted
 *   [a, b]           -> included, quoted size  a' x b'  (as printed in the PDF)
 *   "1250 Sq.Ft"     -> included, quoted as text
 *
 * Plan footprint (what is drawn as a block on the 2D plan):
 *   pw = length along the wall (defaults to first number of the quoted size)
 *   pd = depth into the room (ASSUMPTION - the PDF quotes width x height, not depth)
 *
 * kind:
 *   floor -> solid block on the floor
 *   over  -> overhead cabinet (dashed, drawn above its anchor)
 *   loft  -> loft (dashed, drawn above its anchor)
 *   panel -> thin wall panelling strip
 *   scope -> listed in the quotation only, nothing to draw (finishes, electrical, area work)
 *
 * EDIT THIS FILE to change items, sizes or inclusions.
 */
window.PACKAGES = {
  gold:     { name: "Gold",     price: 4.99,  tagline: "Great choice for rentals or budget friendly starter homes." },
  diamond:  { name: "Diamond",  price: 7.99,  tagline: "Ideal option for families needing style, storage, lasting comfort." },
  platinum: { name: "Platinum", price: 11.99, tagline: "Best pick for luxury homes seeking top finishes, exclusivity." }
};

window.ROOM_TYPES = {
  living:   { label: "Living Area",       color: "#2e86de" },
  dining:   { label: "Dining Area",       color: "#e58e26" },
  kitchen:  { label: "Kitchen",           color: "#10ac84" },
  master:   { label: "Master Bedroom",    color: "#8e44ad" },
  children: { label: "Children's Bedroom",color: "#e84393" },
  guest:    { label: "Guest Bedroom",     color: "#d35400" },
  common:   { label: "Common Works / Entrance", color: "#576574" }
};

const T = (g, d, p) => ({ gold: g, diamond: d, platinum: p });

window.CATALOG = [
  /* 1. LIVING AREA */
  { key: "tv_unit",  room: "living", label: "TV Unit", kind: "floor", pd: 1.5, tiers: T([6,1.5],[6,1.5],[6,1.5]) },
  { key: "tv_panel", room: "living", label: "TV Wall Panelling", kind: "panel", pd: 0.4, anchor: "tv_unit", align: "center", tiers: T(false,[6,7],[6,7]) },

  /* 2. DINING AREA */
  { key: "crockery", room: "dining", label: "Crockery", kind: "floor", pd: 1.5, tiers: T(false,[6,7],[6,7]) },
  { key: "vanity",   room: "dining", label: "Vanity Counter", kind: "floor", pd: 1.5, tiers: T([2,3],[2,3],[2,3]) },

  /* 3. KITCHEN */
  { key: "base",     room: "kitchen", label: "Base Counter", kind: "floor", pd: 2, tiers: T([10,3],[10,3],[10,3]) },
  { key: "overhead", room: "kitchen", label: "Overhead Cabinets", kind: "over", pd: 1.25, anchor: "base", align: "start", tiers: T([8,2],[8,2],[8,2]) },
  { key: "loft",     room: "kitchen", label: "Loft", kind: "loft", pd: 1.0, anchor: "base", align: "start", tiers: T([10,2],[10,2],[10,2]) },
  { key: "tall",     room: "kitchen", label: "Tall Unit", kind: "floor", pd: 2, tiers: T(false,[2,7],[2,7]) },
  { key: "breakfast",room: "kitchen", label: "Breakfast Counter", kind: "floor", pd: 1.5, tiers: T(false,[6,3],[6,3]) },
  { key: "microwave",room: "kitchen", label: "Microwave Oven Organizer", kind: "scope", tiers: T(false,true,true) },
  { key: "wicker",   room: "kitchen", label: "Wicker Baskets Organizer", kind: "scope", tiers: T(false,true,true) },
  { key: "ktop",     room: "kitchen", label: "Kitchen Top Counter", kind: "scope", tiers: T(false,true,true) },
  { key: "dado",     room: "kitchen", label: "Kitchen Dado Tiles", kind: "scope", tiers: T(false,true,true) },
  { key: "quartz",   room: "kitchen", label: "Kitchen Top Counter (Quartz)", kind: "scope", tiers: T(false,false,true) },
  { key: "acrylic",  room: "kitchen", label: "Kitchen All Shutters (Acrylic)", kind: "scope", tiers: T(false,false,true) },
  { key: "laminate", room: "kitchen", label: "Kitchen All Shutters (Laminate)", kind: "scope", tiers: T(true,true,true) },

  /* 4. MASTER BEDROOM */
  { key: "wardrobe", room: "master", label: "Wardrobe", kind: "floor", pd: 2, tiers: T([7,9],[7,9],[7,9]) },
  { key: "bed",      room: "master", label: "Bed", kind: "floor", pw: 6, pd: 6.5, special: "bed", tiers: T(false,false,[6,6.5]) },
  { key: "headboard",room: "master", label: "Bed Headboard", kind: "panel", pd: 0.4, anchor: "bed", align: "center", tiers: T(false,false,[6.5,3.5]) },
  { key: "bedside",  room: "master", label: "Bed Side Table", kind: "floor", pw: 1.5, pd: 1.5, qty: 2, special: "bedside", tiers: T(false,false,[2,1.5]) },
  { key: "dressing", room: "master", label: "Dressing", kind: "floor", pd: 1.5, tiers: T([3,7],[3,7],[3,7]) },
  { key: "tv_unit",  room: "master", label: "TV Unit", kind: "floor", pd: 1.5, tiers: T(false,false,[5,1.5]) },

  /* 5. CHILDREN'S BEDROOM */
  { key: "wardrobe", room: "children", label: "Wardrobe", kind: "floor", pw: 7, pd: 2, tiers: T([7,9],[2,1.5],[2,1.5]),
    note: "PDF prints 2' x 1.5' for Diamond/Platinum (looks like a typo) - plan block drawn at 7' wide. CONFIRM." },
  { key: "windowseat",room: "children", label: "Window Seating Arrangement", kind: "floor", pd: 1.5, tiers: T(false,[3,7],[3,7]) },
  { key: "study",    room: "children", label: "Study Table", kind: "floor", pw: 5, pd: 2, tiers: T(true,[5,1.5],[5,1.5]) },

  /* 6. GUEST BEDROOM */
  { key: "wardrobe", room: "guest", label: "Wardrobe", kind: "floor", pd: 2, tiers: T([7,9],[7,9],[7,9]) },
  { key: "windowseat",room: "guest", label: "Window Seating Arrangement", kind: "floor", pd: 1.5, tiers: T(false,[3.5,2.5],[3.5,2.5]) },
  { key: "tvconsole",room: "guest", label: "TV Console", kind: "floor", pd: 1.5, tiers: T(false,false,[5,1.5]) },

  /* 7. COMMON WORKS (placed in a "Common" room if you draw one, otherwise in the Living room) */
  { key: "falseceil",room: "common", label: "False Ceiling", kind: "scope", tiers: T([7,9],"1250 Sq.Ft","1500 Sq.Ft"),
    note: "PDF prints 7' x 9' for Gold (other tiers are in Sq.Ft). CONFIRM." },
  { key: "arch",     room: "common", label: "Arch Paneling", kind: "panel", pd: 0.4, tiers: T(false,[4,9],[4,9]) },
  { key: "shoerack", room: "common", label: "Shoe Rack", kind: "floor", pd: 1, tiers: T(false,[4,3],[4,3]) },
  { key: "entrance", room: "common", label: "Entrance Door Paneling", kind: "panel", pd: 0.4, tiers: T(false,false,[9,4]) },
  { key: "utility",  room: "common", label: "Utility Storage", kind: "floor", pd: 2, tiers: T(false,[3,2],[3,2]) },
  { key: "electrical",room:"common", label: "Electrical Works", kind: "scope", tiers: T(false,false,true) },
  { key: "ceillights",room:"common", label: "Ceiling Lights", kind: "scope", tiers: T(false,false,true) },
  { key: "profile",  room: "common", label: "Profile Lights", kind: "scope", tiers: T(false,false,true) },
  { key: "pooja",    room: "common", label: "Pooja Unit", kind: "floor", pd: 1.5, tiers: T([3,4.8],[3,7],[3,7]) }
];

window.SECTION_ORDER = ["living","dining","kitchen","master","children","guest","common"];

window.DEFAULT_TERMS = [
  "Prices are indicative for a 3 BHK and are subject to final site measurement and design approval.",
  "Unit sizes are quoted as per package (width x height). Images and 2D layouts are for illustration only; actual design may vary based on client requirements.",
  "Any work not listed above is chargeable separately and will be quoted before execution.",
  "Taxes (GST) are extra unless stated otherwise in the price summary.",
  "Quotation validity as mentioned above. Rates may change after the validity period.",
  "Payment schedule: to be confirmed at the time of booking."
];
