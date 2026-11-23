import { tierById } from "./catalog";
import { defaultCompany } from "./company";
import type { Quote, Room, RoomType } from "./types";

/**
 * Itivas wording from the package PDF. A line starting with "## " is a heading; the lines under it are its points.
 * Lines before the first heading (or terms with no headings at all) form one plain list.
 */
export const DEFAULT_TERMS = [
  "Any items and measurements other than this quotation suggested by the client will be treated as additional work, and payment for the same will be charged extra.",
  "18% GST will be charged extra on the total value.",
  "## Terms & Conditions",
  "The quotation provided is tentative and valid for 30 days from the date of issuance.",
  "Final quotation will depend on actual site measurements, material choices, and approved drawings.",
  "The client should provide electricity, water, toilet facilities, and storage space at the site.",
  "Completion timeline is 60 days from the date of confirmed order and 50% advance payment, subject to the site being ready and free from obstructions, and timely approvals from client.",
  "Any additional works/alterations outside the finalized drawings will require prior approval from the Project manager and will be charged extra.",
  "Alterations or extra works may extend project timelines, which shall be mutually agreed upon.",
  "Images in the proposal are for illustration purposes only; actual design/finish may vary.",
  "Civil, electrical, and plumbing works are not included, unless specifically mentioned.",
  "## Payment Terms",
  "Token Advance: 2,00,000/- required to begin detailed 2D and 3D drawings.",
  "Mobilization Advance: 50% of the total project value before execution begins.",
  "Progress Payment: 30% upon completion of 80% of the work.",
  "Site Completion: 10% upon finishing all site work.",
  "Final Settlement: 10% upon issuance of the final invoice.",
  "## Notes",
  "All works mentioned in the attached quotation will be executed at the project price only.",
  "Any new work, deviation in sizes or materials, or client-requested changes will be charged as extra, as per unit value.",
  "Glass works are included only as part of the furniture listed in the quotation. Glass work in other areas of the flat is excluded.",
  "If there are bends in walls, wardrobe gaps will be covered using putty finishing.",
  "Only plain glass works are included unless specified. Decorative/design glasses and special finishes will be charged extra.",
  "## Not Included",
  "Appliances",
  "Door/window works (e.g., polishing, repairs)",
  "Bathroom works",
  "## Exclusions",
  "Painting work",
  "Electrical modifications and light fixtures",
  "Curtains",
  "Additional accessories in wardrobe",
  "Kitchen sink, dining wash basin, and taps",
  "Water purifier",
  "Air conditioning (A/C) units",
  "Fans",
  "GST @ 18%",
  "## Material Specifications",
  "Plywood: Premium 710 BWP Grade",
  "Outer Laminate: 1mm thick",
  "Inner Laminate: 0.8mm thick",
  "Hardware: Godrej & Ebco Equivalent",
  "Kitchen Base Counter Top: Varies as per Package",
  "Ceiling: Gypsum Board (Gyproc)",
  "Bed Hydraulic Mechanism: Hafele",
].join("\n");

/** Splits terms text into headed groups for display. Text with no headings is one group without a heading. */
export function termGroups(
  text: string,
): { heading?: string; items: string[] }[] {
  const out: { heading?: string; items: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## "))
      out.push({ heading: line.slice(3).trim(), items: [] });
    else {
      if (out.length === 0) out.push({ items: [] });
      out[out.length - 1].items.push(line);
    }
  }
  return out.filter((g) => g.items.length > 0);
}

/** What new quotations start with. The admin's saved settings replace these once loaded (see lib/store.ts). */
export const appDefaults = {
  gstPct: 18,
  terms: DEFAULT_TERMS,
  logoUrl: "",
  company: defaultCompany(),
};

export const uid = () => Math.random().toString(36).slice(2, 9);

export function blankQuote(): Quote {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    ref: `ITV-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${uid().slice(0, 3).toUpperCase()}`,
    rev: "A",
    date: d.toISOString().slice(0, 10),
    client: {
      name: "",
      phone: "",
      email: "",
      project: "",
      address: "",
      flat: "3 BHK",
    },
    tier: "gold",
    price: tierById("gold").price,
    extras: [],
    discount: 0,
    gstPct: appDefaults.gstPct,
    rooms: [],
    terms: appDefaults.terms,
  };
}

export function newRoom(
  type: RoomType,
  name: string,
  w: number,
  l: number,
): Room {
  return {
    id: uid(),
    name,
    type,
    w,
    l,
    door: { wall: "S", offset: 0.5, width: 3 },
    windows: [],
  };
}
