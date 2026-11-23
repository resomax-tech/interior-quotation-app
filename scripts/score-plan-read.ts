// Scores plan-reading answers against hand-checked printed sizes.
// Usage: node --import ./scripts/register-ts.mjs scripts/score-plan-read.ts <evalDir> <prefix>
// Reads <evalDir>/gt.json and <evalDir>/<prefix>-<n>.json (n = 1..7).
import fs from "node:fs";
import path from "node:path";
import { PlanReadZ, toRooms } from "../lib/planRead";

const [dir, prefix] = process.argv.slice(2);
const gt = JSON.parse(fs.readFileSync(path.join(dir, "gt.json"), "utf8")) as Record<string, { rooms: [number, number, string][] }>;
const TOL = 0.6; // ft; printed sizes are read to the inch, so allow a small slack
const close = (a: number, b: number) => Math.abs(a - b) <= TOL;

let hit = 0, total = 0, extras = 0, swapped = 0, schemaFail = 0;
for (const n of Object.keys(gt)) {
  const f = path.join(dir, `${prefix}-${n}.json`);
  if (!fs.existsSync(f)) { console.log(`plan ${n}: no file`); continue; }
  let read;
  try { read = PlanReadZ.parse(JSON.parse(fs.readFileSync(f, "utf8"))); } catch (e) { schemaFail++; console.log(`plan ${n}: schema FAIL ${(e as Error).message.slice(0, 120)}`); continue; }
  const used = new Set<number>();
  const missing: string[] = [];
  let planHit = 0;
  for (const [w, l, name] of gt[n].rooms) {
    total++;
    const i = read.rooms.findIndex((r, k) => !used.has(k) && ((close(r.width_ft, w) && close(r.length_ft, l)) || (close(r.width_ft, l) && close(r.length_ft, w))));
    if (i < 0) { missing.push(`${name} ${w}x${l}`); continue; }
    used.add(i); hit++; planHit++;
    if (!(close(read.rooms[i].width_ft, w) && close(read.rooms[i].length_ft, l))) swapped++;
  }
  const ex = read.rooms.filter((_, k) => !used.has(k));
  extras += ex.length;
  const clean = toRooms(read);
  console.log(`plan ${n}: ${planHit}/${gt[n].rooms.length} sizes right; returned ${read.rooms.length}; dropped by cleaner ${clean.dropped.length}`);
  if (missing.length) console.log(`   missing/wrong: ${missing.join("; ")}`);
  if (ex.length) console.log(`   other rooms: ${ex.map((r) => `${r.name} ${r.width_ft}x${r.length_ft}${r.size_source === "estimated" ? "(est)" : ""}`).join("; ")}`);
}
console.log(`\n${prefix}: ${hit}/${total} printed sizes matched (${Math.round((100 * hit) / total)}%), ${swapped} with width/length swapped, ${extras} extra rooms, ${schemaFail} schema failures`);
