// Door-wall accuracy per model against hand-checked main-entry walls.
// Usage: node scripts/score-doors.mjs <evalDir> <prefix>   (reads <prefix>-<plan>.json)
import fs from "node:fs";
import path from "node:path";
const [dir, prefix] = process.argv.slice(2);
const gt = JSON.parse(fs.readFileSync(path.join(dir, "doorgt.json"), "utf8"));
const close = (a, b) => Math.abs(a - b) <= 0.7;
let ok = 0, tot = 0, found = 0;
const lines = [];
for (const n of Object.keys(gt)) {
  const f = path.join(dir, `${prefix}-${n}.json`);
  if (!fs.existsSync(f)) { lines.push(`plan ${n}: no file`); continue; }
  const rooms = JSON.parse(fs.readFileSync(f, "utf8")).rooms;
  const used = new Set();
  for (const [w, l, wall, name] of gt[n]) {
    tot++;
    const i = rooms.findIndex((r, k) => !used.has(k) && ((close(r.width_ft, w) && close(r.length_ft, l)) || (close(r.width_ft, l) && close(r.length_ft, w))));
    if (i < 0) { lines.push(`  ${n} ${name}: room not found`); continue; }
    used.add(i); found++;
    const got = rooms[i].door.wall;
    if (got === wall) ok++; else lines.push(`  ${n} ${name}: expected ${wall}, got ${got}`);
  }
}
console.log(lines.join("\n"));
console.log(`${prefix}: doors on the right wall ${ok}/${tot} (rooms found ${found}/${tot})`);
