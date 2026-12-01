// The quotation number. Needs no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { newRef } from "../lib/ref";

test("a quotation number is the date and four random characters, with no running count", () => {
  const refs = Array.from({ length: 50 }, () =>
    newRef(new Date("2026-12-01T06:00:00Z")),
  );
  for (const r of refs)
    assert.match(r, /^ITV-261201-[23456789BCDFGHJKMNPQRSTVWXZ]{4}$/);
  assert.ok(new Set(refs).size > 45);
});

test("the date in the number is the date in India, whatever the server's clock zone", () => {
  assert.match(newRef(new Date("2026-12-31T18:29:00Z")), /^ITV-261231-/);
  assert.match(newRef(new Date("2026-12-31T18:30:00Z")), /^ITV-270101-/);
});
