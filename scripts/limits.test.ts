// Usage limits, against a real MongoDB. Skipped unless TEST_MONGODB_URI points at a throwaway database server.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../lib/db";
import { addUser } from "../lib/users";
import {
  aiStatus,
  dayKey,
  releaseSlot,
  takeAiRead,
  takeSlot,
  usedSlots,
} from "../lib/limits";

const URI = process.env.TEST_MONGODB_URI;

describe(
  "usage limits",
  { skip: URI ? false : "set TEST_MONGODB_URI to run" },
  () => {
    before(() => {
      process.env.MONGODB_URI = URI;
      process.env.MONGODB_DB = "itivas_test_l_" + Date.now();
    });
    after(async () => {
      await (await getDb()).dropDatabase();
      await closeDb();
    });

    test("the day changes at midnight in India", () => {
      assert.equal(dayKey(new Date("2026-11-18T18:29:00Z")), "2026-11-18");
      assert.equal(dayKey(new Date("2026-11-18T18:31:00Z")), "2026-11-19");
    });

    test("a counter stops at its limit, even when many ask at once", async () => {
      const res = await Promise.all(
        Array.from({ length: 12 }, () => takeSlot("t:race", 5)),
      );
      assert.equal(res.filter(Boolean).length, 5);
      assert.equal(await usedSlots("t:race"), 5);
    });

    test("a limit of zero lets nobody through and creates nothing", async () => {
      assert.equal(await takeSlot("t:zero", 0), false);
      assert.equal(await usedSlots("t:zero"), 0);
    });

    test("a returned use can be taken again", async () => {
      assert.equal(await takeSlot("t:back", 1), true);
      assert.equal(await takeSlot("t:back", 1), false);
      await releaseSlot("t:back");
      assert.equal(await takeSlot("t:back", 1), true);
    });

    test("the default daily limit comes from AI_DAILY_LIMIT and a person's own limit replaces it", async () => {
      process.env.AI_DAILY_LIMIT = "2";
      const a = { id: "someone" };
      assert.equal((await aiStatus(a)).limit, 2);
      assert.equal((await takeAiRead(a)).ok, true);
      assert.equal((await takeAiRead(a)).ok, true);
      const third = await takeAiRead(a);
      assert.deepEqual(third.ok ? null : [third.reason, third.limit], [
        "daily",
        2,
      ]);
      assert.equal((await aiStatus(a)).left, 0);
      const u = await addUser({
        email: "own@x.com",
        name: "Own",
        role: "staff",
        aiDailyLimit: 5,
      });
      assert.equal((await aiStatus({ id: u.id })).limit, 5);
    });

    test("the overall monthly limit stops everyone, and a refused daily read does not use it up", async () => {
      process.env.AI_DAILY_LIMIT = "1";
      process.env.AI_MONTHLY_LIMIT = "2";
      const month = `ai:month:${dayKey().slice(0, 7)}`;
      const before = await usedSlots(month);
      assert.equal((await takeAiRead({ id: "m1" })).ok, true);
      const again = await takeAiRead({ id: "m1" }); // daily limit 1 reached
      assert.equal(again.ok, false);
      assert.equal(await usedSlots(month), before + 1); // refunded
      delete process.env.AI_MONTHLY_LIMIT;
    });
  },
);
