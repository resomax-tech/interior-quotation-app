// Admin settings, against a real MongoDB. Skipped unless TEST_MONGODB_URI points at a throwaway database server.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../lib/db";
import { defaultSettings, getSettings, saveSettings } from "../lib/settings";

const URI = process.env.TEST_MONGODB_URI;

describe("settings", { skip: URI ? false : "set TEST_MONGODB_URI to run" }, () => {
  before(() => {
    process.env.MONGODB_URI = URI;
    process.env.MONGODB_DB = "itivas_test_s_" + Date.now();
  });
  after(async () => {
    await (await getDb()).dropDatabase();
    await closeDb();
  });

  test("nothing saved gives the built-in values", async () => {
    assert.deepEqual(await getSettings(), defaultSettings());
  });

  test("saved prices, GST and terms come back", async () => {
    const s = defaultSettings();
    s.tiers.gold.price = 550000;
    s.gstPct = 12;
    s.terms = "Valid for 30 days.";
    assert.ok(await saveSettings(s, "Admin"));
    const back = await getSettings();
    assert.equal(back.tiers.gold.price, 550000);
    assert.equal(back.tiers.platinum.price, 1199000);
    assert.equal(back.gstPct, 12);
    assert.equal(back.terms, "Valid for 30 days.");
  });

  test("invalid settings are refused and change nothing", async () => {
    const bad = defaultSettings();
    bad.gstPct = 150;
    assert.equal(await saveSettings(bad, "Admin"), null);
    const neg = defaultSettings();
    neg.tiers.gold.price = -5;
    assert.equal(await saveSettings(neg, "Admin"), null);
    assert.equal(await saveSettings({ nope: 1 }, "Admin"), null);
    assert.equal((await getSettings()).gstPct, 12);
  });
});
