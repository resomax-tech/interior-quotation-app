import { legend } from "./placement";
import {
  EXTRA_MAX_MM,
  EXTRA_MM,
  PIC_MIN_MM,
  PIC_USUAL_MAX_MM,
  photoBlockMm,
  photoSpec,
  picMaxMm,
} from "./roomImages";
import type { RoomResult, TierId } from "./types";

/**
 * Works out how the quotation PDF is laid out for any plan: the size of the whole-plan picture, where the unit list goes,
 * which rooms share a page, and how large each room's photo is, so every page is well filled.
 * All sizes are in mm on A4 with 11 mm side margins, 10 mm top and 16 mm bottom margins (271 mm of height).
 * The heights are estimates of what the page really draws; PDF_LAYOUT.md has the rules.
 */
export const PAGE_MM = 266; // 271 mm of page height less a small safety gap

const HEAD_MM = 62; // title block, client details and price line on page 1
const OVERVIEW_TITLE_MM = 18; // "Floor plan" heading and the one-line note
const LIST_LINE_MM = 3.7;
const ROOM_HEAD_MM = 14;
const ROW_MM = 7.2;
const GAP_MM = 9;
const PLAN_MIN_MM = 75;
const PLAN_MAX_MM = 125;

export interface RoomLayout {
  /** width in mm of the room's main photo (0 when the room has no photo block) */
  picMm: number;
  /** height in mm of the row of extra pictures */
  extraMm: number;
  /** width in mm of the room plan; 0 means the usual size */
  planMm: number;
  /** extra space in mm under this room, when the page still has blank space after everything has grown */
  gapMm: number;
  /** this room starts a new page */
  breakBefore: boolean;
}

export interface PdfLayout {
  /** the tallest the whole-plan picture may be, in mm */
  planMm: number;
  /** the unit list starts a new page because there is no room for it under the plan */
  listOnNewPage: boolean;
  rooms: RoomLayout[];
}

/** Width of a room plan on the page: up to 110 mm, narrowed for tall rooms so the plan stays under about 100 mm high; this keeps the plan block and the photo block about equal in size. */
export function planWidthMm(w: number, l: number) {
  return Math.round(Math.min(110, Math.max(40, (100 * w) / l)));
}

/** Estimated height of the unit list under the whole plan (two columns, grouped by room). */
export function unitListMm(results: RoomResult[]) {
  let lines = 0;
  for (const r of results) {
    const rows = legend(r).length;
    if (rows) lines += rows + 1.4;
  }
  return lines === 0 ? 0 : Math.ceil(lines / 2) * LIST_LINE_MM + 9;
}

export function planPdfLayout(
  results: RoomResult[],
  tier: TierId,
  opts: { hasPlan: boolean; hasOverview: boolean },
): PdfLayout {
  // page 1: the plan takes what the unit list leaves, within limits
  let planMm = 0;
  let listOnNewPage = false;
  let cursor = HEAD_MM;
  if (opts.hasPlan) {
    if (opts.hasOverview) {
      const list = unitListMm(results);
      const room = PAGE_MM - HEAD_MM - OVERVIEW_TITLE_MM - list;
      if (room >= PLAN_MIN_MM) {
        planMm = Math.min(PLAN_MAX_MM, room);
        cursor += OVERVIEW_TITLE_MM + planMm + list;
      } else {
        // many units: a big plan on page 1 and the list starts page 2
        planMm = PLAN_MAX_MM - 10;
        listOnNewPage = true;
        cursor = list;
      }
    } else {
      planMm = 110;
      cursor += OVERVIEW_TITLE_MM + planMm;
    }
  }

  // rooms: smallest and largest height of each room block
  const seen = new Set<string>();
  const blocks = results.map((r) => {
    const rows = legend(r).length + r.listed.length + r.unplaced.length;
    const planW = planWidthMm(r.room.w, r.room.l);
    const planH = (planW * r.room.l) / r.room.w + 6;
    const tableH = 9 + rows * ROW_MM;
    const top = ROOM_HEAD_MM + Math.max(planH, tableH) + GAP_MM;
    const first = !seen.has(r.room.type);
    seen.add(r.room.type);
    const spec = first ? photoSpec(r.room.type, tier) : null;
    const geo = { w: r.room.w, l: r.room.l, planW, planH, tableH };
    if (!spec) return { top, min: top, max: top, spec: null, maxPic: 0, geo };
    // a picture with no pointers is kept to about the width of the plan and table block, so neither dominates
    const equalCap = spec.pointers.length === 0 ? 135 : PIC_USUAL_MAX_MM;
    const maxPic = Math.max(
      PIC_MIN_MM,
      Math.min(equalCap, picMaxMm(spec.pad.left + spec.pad.right)),
    );
    return {
      top,
      min: top + photoBlockMm(spec, PIC_MIN_MM),
      max: top + photoBlockMm(spec, maxPic),
      spec,
      maxPic,
      geo,
    };
  });

  // pack the rooms onto pages in order; leftover room on a page makes its photos larger
  const out: RoomLayout[] = blocks.map(() => ({
    picMm: 0,
    extraMm: EXTRA_MM,
    planMm: 0,
    gapMm: 0,
    breakBefore: false,
  }));
  let pageStart = 0;
  let used = cursor > PAGE_MM * 0.85 ? PAGE_MM + 1 : cursor; // a nearly full page 1 closes
  const close = (from: number, to: number, usedMm: number) => {
    // rooms from..to-1 share a page; hand the free space to their photos
    const free = Math.max(0, PAGE_MM - usedMm);
    const grow = blocks
      .slice(from, to)
      .reduce((s, b) => s + (b.max - b.min), 0);
    const t = grow > 0 ? Math.min(1, free / grow) : 0;
    for (let i = from; i < to; i++) {
      const b = blocks[i];
      out[i].picMm = b.spec ? PIC_MIN_MM + t * (b.maxPic - PIC_MIN_MM) : 0;
    }
    // photos are at their largest and the page still has room: the extra pictures grow
    const left = free - grow;
    const withExtras = blocks.slice(from, to).filter((b) => b.spec?.extras);
    if (left > 0 && withExtras.length) {
      const add = Math.min(EXTRA_MAX_MM - EXTRA_MM, left / withExtras.length);
      for (let i = from; i < to; i++)
        if (blocks[i].spec?.extras) out[i].extraMm = EXTRA_MM + add;
    }
    // still room under the pictures: they keep growing, up to the full page width, so no blank space is left
    let spare =
      left -
      (withExtras.length ? (EXTRA_MAX_MM - EXTRA_MM) * withExtras.length : 0);
    // pictures cannot grow much more: half of what is left makes the room plans larger, so plan and picture stay about equal
    if (spare > 4) {
      const share = spare / 2 / (to - from);
      let used = 0;
      for (let i = from; i < to; i++) {
        const g = blocks[i].geo;
        const base = Math.max(g.planH, g.tableH);
        const wanted = base + share;
        const newW = Math.min(125, g.planW * 1.45, ((wanted - 6) * g.w) / g.l);
        if (newW > g.planW) {
          const newH = (newW * g.l) / g.w + 6;
          used += Math.max(0, newH - base);
          out[i].planMm = Math.round(newW);
        }
      }
      spare -= used;
    }
    const grower = blocks.slice(from, to).filter((b) => b.spec);
    if (spare > 0 && grower.length) {
      const rate = (b: (typeof blocks)[number]) => {
        const sp = b.spec!;
        const padH = (sp.pad.left + sp.pad.right) / 100;
        return sp.ratio + (sp.pad.top + sp.pad.bottom) / 100 / (1 - padH);
      };
      const per = spare / grower.reduce((s, b) => s + rate(b), 0);
      for (let i = from; i < to; i++) {
        const b = blocks[i];
        if (!b.spec) continue;
        const cap = picMaxMm(b.spec.pad.left + b.spec.pad.right);
        out[i].picMm = Math.min(cap, b.maxPic + per);
      }
    }
    // last: any space that is still blank is spread as even gaps between the rooms on the page
    let blank = Math.max(0, spare);
    for (let i = from; i < to; i++) {
      const b = blocks[i];
      if (b.spec && spare > 0) {
        const sp = b.spec;
        const padH = (sp.pad.left + sp.pad.right) / 100;
        const r = sp.ratio + (sp.pad.top + sp.pad.bottom) / 100 / (1 - padH);
        blank -= Math.max(0, out[i].picMm - b.maxPic) * r;
      }
    }
    // extra air above each picture, so blank space sits between plan and picture and not only at the page bottom.
    // The air is taken out of the picture's own height, so the room never gets taller and can never overflow the page.
    if (blank > 4) {
      for (let i = from; i < to; i++) {
        const b = blocks[i];
        if (!b.spec) continue;
        const sp = b.spec;
        const padH = (sp.pad.left + sp.pad.right) / 100;
        const r = sp.ratio + (sp.pad.top + sp.pad.bottom) / 100 / (1 - padH);
        const gap = Math.min(8, Math.max(0, (out[i].picMm - PIC_MIN_MM) * r));
        out[i].picMm -= gap / r;
        out[i].gapMm = gap;
      }
    }
  };
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (used > PAGE_MM || (used > 0 && used + b.min > PAGE_MM)) {
      // this room does not fit under what is already on the page: it starts a new page
      if (i > pageStart) close(pageStart, i, used);
      out[i].breakBefore = true;
      used = 0;
      pageStart = i;
    }
    used += b.min;
  }
  if (blocks.length) close(pageStart, blocks.length, used);
  return { planMm, listOnNewPage, rooms: out };
}
