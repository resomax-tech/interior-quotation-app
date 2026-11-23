import assert from "node:assert/strict";
import { test } from "node:test";
import { planQuote } from "../lib/placement";
import { PAGE_MM, planPdfLayout, unitListMm } from "../lib/pdfLayout";
import { sampleRooms } from "./fixtures";
import type { TierId } from "../lib/types";

const quote = (n: number, tier: TierId) => {
  const base = sampleRooms();
  const rooms = Array.from({ length: n }, (_, i) => ({
    ...base[i % base.length],
    id: `r${i}`,
  }));
  return planQuote({ rooms, tier, manual: undefined, vastu: undefined });
};

test("the plan is as large as the unit list allows, within limits", () => {
  for (const tier of ["gold", "diamond", "platinum"] as TierId[]) {
    for (const n of [1, 3, 8, 14]) {
      const res = quote(n, tier);
      const l = planPdfLayout(res, tier, { hasPlan: true, hasOverview: true });
      assert.ok(l.planMm >= 70 && l.planMm <= 125, `plan ${l.planMm}mm`);
      assert.equal(l.rooms.length, n);
    }
  }
});

test("many units move the list to the next page instead of shrinking the plan", () => {
  const res = quote(14, "platinum");
  assert.ok(unitListMm(res) > 80);
  const l = planPdfLayout(res, "platinum", {
    hasPlan: true,
    hasOverview: true,
  });
  assert.equal(l.listOnNewPage, true);
  assert.ok(l.planMm >= 100);
});

test("a short list stays under the plan on page 1", () => {
  const res = quote(1, "gold");
  const l = planPdfLayout(res, "gold", { hasPlan: true, hasOverview: true });
  assert.equal(l.listOnNewPage, false);
});

test("the first room starts a new page when page 1 is nearly full", () => {
  const res = quote(8, "platinum");
  const l = planPdfLayout(res, "platinum", {
    hasPlan: true,
    hasOverview: true,
  });
  assert.equal(l.rooms[0].breakBefore, true);
});

test("photos are sized between the smallest and the largest allowed", () => {
  const res = quote(6, "platinum");
  const l = planPdfLayout(res, "platinum", {
    hasPlan: false,
    hasOverview: false,
  });
  for (const r of l.rooms)
    assert.ok(r.picMm === 0 || (r.picMm >= 70 && r.picMm <= 165));
});

test("no quotation without a plan or rooms breaks the layout", () => {
  const l = planPdfLayout([], "gold", { hasPlan: false, hasOverview: false });
  assert.deepEqual(l.rooms, []);
  assert.ok(PAGE_MM > 200);
});
