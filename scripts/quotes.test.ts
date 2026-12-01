// Saving quotes on the server, against a real MongoDB. Skipped unless TEST_MONGODB_URI points at a throwaway database server.
import { after, before, describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../lib/db";
import {
  MAX_QUOTE_BYTES,
  createQuote,
  duplicateQuote,
  getQuote,
  listQuotes,
  removeQuote,
  saveQuote,
  setStatus,
  type Viewer,
} from "../lib/quotes";
import { blankQuote, newRoom } from "../lib/samples";
import type { Quote } from "../lib/types";

const URI = process.env.TEST_MONGODB_URI;
const admin: Viewer = { id: "u-admin", name: "Admin", role: "admin" };
const ravi: Viewer = { id: "u-ravi", name: "Ravi", role: "staff" };
const anita: Viewer = { id: "u-anita", name: "Anita", role: "staff" };

const quote = (name: string, extra: Partial<Quote> = {}): Quote => {
  const q = blankQuote();
  q.client.name = name;
  q.client.project = name + " project";
  q.rooms = [newRoom("living", "Living", 12, 14)];
  return { ...q, ...extra };
};

describe(
  "saved quotes",
  { skip: URI ? false : "set TEST_MONGODB_URI to run" },
  () => {
    before(() => {
      process.env.MONGODB_URI = URI;
      process.env.MONGODB_DB = "itivas_test_q_" + Date.now();
    });
    after(async () => {
      await (await getDb()).dropDatabase();
      await closeDb();
    });

    test("the server gives each quote its own number and ignores the one the browser made up", async () => {
      const a = await createQuote(ravi, quote("First", { ref: "MY-OWN-REF" }));
      const b = await createQuote(ravi, quote("Second"));
      assert.match(a!.ref, /^ITV-\d{6}-[2-9B-Z]{4}$/);
      assert.match(b!.ref, /^ITV-\d{6}-[2-9B-Z]{4}$/);
      assert.notEqual(a!.ref, b!.ref);
      const opened = await getQuote(ravi, a!.id);
      assert.equal(opened?.quote.ref, a!.ref);
      assert.equal(opened?.quote.cloudId, a!.id);
      assert.equal(opened?.quote.version, 1);
    });

    test("numbers stay unique when several people save at the same moment", async () => {
      const all = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          createQuote(i % 2 ? ravi : anita, quote("Parallel " + i)),
        ),
      );
      const refs = new Set(all.map((s) => s!.ref));
      assert.equal(refs.size, 12);
    });

    test("a number that is already taken is replaced by another", async () => {
      // the random part comes out the same twice, then differs
      let calls = 0;
      const m = mock.method(crypto, "getRandomValues", (a: Uint8Array) =>
        a.fill(++calls < 3 ? 0 : 1),
      );
      try {
        const a = (await createQuote(ravi, quote("Clash one")))!;
        const b = (await createQuote(ravi, quote("Clash two")))!;
        assert.ok(a.ref.endsWith("-2222"));
        assert.ok(b.ref.endsWith("-3333"));
      } finally {
        m.mock.restore();
      }
    });

    test("things that are not quotes, and quotes that are far too big, are refused", async () => {
      assert.equal(await createQuote(ravi, null), null);
      assert.equal(await createQuote(ravi, { hello: 1 }), null);
      assert.equal(
        await createQuote(ravi, { ...quote("X"), tier: "silver" }),
        null,
      );
      assert.equal(
        await createQuote(
          ravi,
          quote("Big", { plan: "x".repeat(MAX_QUOTE_BYTES + 1) }),
        ),
        null,
      );
    });

    test("cloud fields sent by the browser are not trusted", async () => {
      const s = await createQuote(
        ravi,
        quote("Spoof", { cloudId: "someone-else", version: 99 }),
      );
      const o = await getQuote(ravi, s!.id);
      assert.equal(o?.version, 1);
      assert.equal(o?.quote.cloudId, s!.id);
    });

    test("staff see, open, change, delete and copy only the quotes they created", async () => {
      const mine = (await createQuote(ravi, quote("Ravi client")))!;
      const hers = (await createQuote(anita, quote("Anita client")))!;
      const raviList = (await listQuotes(ravi)).map((r) => r.id);
      assert.ok(raviList.includes(mine.id));
      assert.ok(!raviList.includes(hers.id));
      assert.equal(await getQuote(ravi, hers.id), null);
      assert.deepEqual(await saveQuote(ravi, hers.id, quote("Hijack"), 1), {
        ok: false,
        reason: "notfound",
      });
      assert.deepEqual(
        await saveQuote(ravi, hers.id, quote("Hijack"), 1, true),
        { ok: false, reason: "notfound" },
      );
      assert.equal(await setStatus(ravi, hers.id, "lost"), false);
      assert.equal(await removeQuote(ravi, hers.id), false);
      assert.equal(await duplicateQuote(ravi, hers.id), null);
      // nothing of Anita's was touched
      const still = await getQuote(anita, hers.id);
      assert.equal(still?.quote.client.name, "Anita client");
      assert.equal(still?.status, "draft");
    });

    test("an admin sees and changes every quote, and the copy belongs to the admin", async () => {
      const hers = (await createQuote(anita, quote("Anita again")))!;
      const ids = (await listQuotes(admin)).map((r) => r.id);
      assert.ok(ids.includes(hers.id));
      assert.equal(
        (await saveQuote(admin, hers.id, quote("Anita again, edited"), 1)).ok,
        true,
      );
      assert.equal(await setStatus(admin, hers.id, "issued"), true);
      const copy = await duplicateQuote(admin, hers.id);
      assert.ok(copy);
      assert.equal(
        (await listQuotes(anita)).some((r) => r.id === copy!.id),
        false,
      );
      assert.equal(
        (await listQuotes(admin)).find((r) => r.id === copy!.id)?.ownerName,
        "Admin",
      );
    });

    test("saving bumps the version; a stale copy is refused unless the person chooses to keep theirs", async () => {
      const s = (await createQuote(ravi, quote("Versions")))!;
      const r2 = await saveQuote(ravi, s.id, quote("Versions v2"), 1);
      assert.deepEqual(
        { ok: r2.ok, version: r2.ok && r2.version },
        { ok: true, version: 2 },
      );
      const stale = await saveQuote(ravi, s.id, quote("From an old copy"), 1);
      assert.deepEqual(stale, {
        ok: false,
        reason: "conflict",
        latestVersion: 2,
      });
      assert.equal(
        (await getQuote(ravi, s.id))?.quote.client.name,
        "Versions v2",
      ); // not overwritten
      const forced = await saveQuote(ravi, s.id, quote("Mine wins"), 1, true);
      assert.deepEqual(
        { ok: forced.ok, version: forced.ok && forced.version },
        { ok: true, version: 3 },
      );
      assert.equal(
        (await getQuote(ravi, s.id))?.quote.client.name,
        "Mine wins",
      );
    });

    test("a conflict says which browser made the newer save", async () => {
      const s = (await createQuote(ravi, quote("Device"), "draft", "dev-A"))!;
      assert.equal(
        (await saveQuote(ravi, s.id, quote("From B"), 1, false, "dev-B")).ok,
        true,
      );
      const stale = await saveQuote(
        ravi,
        s.id,
        quote("From A, old"),
        1,
        false,
        "dev-A",
      );
      assert.deepEqual(stale, {
        ok: false,
        reason: "conflict",
        latestVersion: 2,
        latestSavedBy: "dev-B",
      });
    });

    test("two saves at the same moment from the same version: exactly one wins", async () => {
      const s = (await createQuote(ravi, quote("Race")))!;
      const res = await Promise.all([
        saveQuote(ravi, s.id, quote("A"), 1),
        saveQuote(ravi, s.id, quote("B"), 1),
        saveQuote(ravi, s.id, quote("C"), 1),
      ]);
      assert.equal(res.filter((r) => r.ok).length, 1);
      assert.equal(
        res.filter((r) => !r.ok && r.reason === "conflict").length,
        2,
      );
      assert.equal((await getQuote(ravi, s.id))?.version, 2);
    });

    test("the quote number cannot be changed by a save", async () => {
      const s = (await createQuote(ravi, quote("Ref lock")))!;
      await saveQuote(ravi, s.id, quote("Ref lock", { ref: "FAKE-1" }), 1);
      const o = await getQuote(ravi, s.id);
      assert.equal(o?.ref, s.ref);
      assert.equal(o?.quote.ref, s.ref);
    });

    test("the list carries the summary fields but not the quote itself, newest first", async () => {
      const older = (await createQuote(ravi, quote("Older")))!;
      await new Promise((r) => setTimeout(r, 15));
      const newer = (await createQuote(
        ravi,
        quote("Newer", { tier: "platinum", price: 1199000 }),
      ))!;
      const rows = await listQuotes(ravi);
      assert.ok(
        rows.findIndex((r) => r.id === newer.id) <
          rows.findIndex((r) => r.id === older.id),
      );
      const row = rows.find((r) => r.id === newer.id)!;
      assert.equal(row.tier, "platinum");
      assert.equal(row.total, 1414820); // 11,99,000 + 18% GST
      assert.equal(row.rooms, 1);
      assert.equal("data" in row, false);
      assert.equal(row.status, "draft");
    });

    test("a copy gets a new number, revision A, today's date and no history, and the original is untouched", async () => {
      const src = (await createQuote(
        ravi,
        quote("Original", {
          rev: "C",
          revisions: [
            {
              rev: "A",
              date: "2026-01-01",
              note: "",
              snapshot: quote("old") as never,
            },
          ],
        }),
      ))!;
      const copy = (await duplicateQuote(ravi, src.id))!;
      const c = (await getQuote(ravi, copy.id))!;
      assert.notEqual(copy.ref, src.ref);
      assert.equal(c.quote.client.name, "Original (copy)");
      assert.equal(c.quote.rev, "A");
      assert.equal(c.quote.revisions, undefined);
      assert.equal((await getQuote(ravi, src.id))?.quote.rev, "C");
    });

    test("status changes and delete work, and ids that are not ids are just not found", async () => {
      const s = (await createQuote(ravi, quote("Status")))!;
      assert.equal(await setStatus(ravi, s.id, "accepted"), true);
      assert.equal((await getQuote(ravi, s.id))?.status, "accepted");
      assert.equal(await setStatus(ravi, s.id, "bogus" as never), false);
      assert.equal(await removeQuote(ravi, s.id), true);
      assert.equal(await getQuote(ravi, s.id), null);
      assert.equal(await getQuote(ravi, "not-an-id"), null);
      assert.equal(await removeQuote(ravi, "123"), false);
    });
  },
);
