// The staff list rules, against a real MongoDB. Skipped unless TEST_MONGODB_URI points at a throwaway database server.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../lib/db";
import {
  activeAdminCount,
  addUser,
  findAllowedUser,
  listUsers,
  removeUser,
  updateUser,
  wouldLeaveNoAdmin,
} from "../lib/users";

const URI = process.env.TEST_MONGODB_URI;

describe(
  "staff list",
  { skip: URI ? false : "set TEST_MONGODB_URI to run" },
  () => {
    before(() => {
      process.env.MONGODB_URI = URI;
      process.env.MONGODB_DB = "itivas_test_" + Date.now();
      process.env.ADMIN_EMAILS = "Boss@Example.com, owner@example.com";
    });
    after(async () => {
      await (await getDb()).dropDatabase();
      await closeDb();
    });

    test("a stranger cannot get in", async () => {
      assert.equal(await findAllowedUser("nobody@example.com"), null);
    });

    test("an email in ADMIN_EMAILS becomes an admin on first use, whatever its letter case", async () => {
      const u = await findAllowedUser("BOSS@example.com", "The Boss");
      assert.equal(u?.role, "admin");
      assert.equal(u?.active, true);
      assert.equal(u?.email, "boss@example.com");
      assert.equal(
        (await listUsers()).filter((x) => x.email === "boss@example.com")
          .length,
        1,
      ); // not added twice
    });

    test("staff added by the admin can sign in, in any letter case, and are not admins", async () => {
      await addUser({ email: "Ravi@Example.com", name: "Ravi", role: "staff" });
      const u = await findAllowedUser("ravi@example.COM");
      assert.equal(u?.role, "staff");
      assert.equal(u?.name, "Ravi");
    });

    test("the same email cannot be added twice", async () => {
      await assert.rejects(
        () => addUser({ email: "ravi@example.com", name: "", role: "staff" }),
        (e: { code?: number }) => e.code === 11000,
      );
    });

    test("a person who is turned off cannot sign in until turned back on", async () => {
      const [ravi] = (await listUsers()).filter(
        (x) => x.email === "ravi@example.com",
      );
      await updateUser(ravi.id, { active: false });
      assert.equal(await findAllowedUser("ravi@example.com"), null);
      await updateUser(ravi.id, { active: true });
      assert.notEqual(await findAllowedUser("ravi@example.com"), null);
    });

    test("a custom daily AI limit can be set and cleared", async () => {
      const [ravi] = (await listUsers()).filter(
        (x) => x.email === "ravi@example.com",
      );
      assert.equal(
        (await updateUser(ravi.id, { aiDailyLimit: 25 }))?.aiDailyLimit,
        25,
      );
      assert.equal(
        (await updateUser(ravi.id, { aiDailyLimit: 0 }))?.aiDailyLimit,
        0,
      ); // zero means none allowed, not "default"
      assert.equal(
        (await updateUser(ravi.id, { aiDailyLimit: null }))?.aiDailyLimit,
        null,
      );
    });

    test("the last active admin cannot be demoted, turned off or removed", async () => {
      const all = await listUsers();
      const boss = all.find((x) => x.email === "boss@example.com")!;
      assert.equal(await activeAdminCount(), 1);
      assert.equal(await wouldLeaveNoAdmin(boss.id, { role: "staff" }), true);
      assert.equal(await wouldLeaveNoAdmin(boss.id, { active: false }), true);
      // with a second admin it is allowed
      const owner = await findAllowedUser("owner@example.com");
      assert.equal(await activeAdminCount(), 2);
      assert.equal(await wouldLeaveNoAdmin(boss.id, { role: "staff" }), false);
      assert.equal(owner?.role, "admin");
    });

    test("changing a staff member never counts as losing an admin", async () => {
      const ravi = (await listUsers()).find(
        (x) => x.email === "ravi@example.com",
      )!;
      assert.equal(await wouldLeaveNoAdmin(ravi.id, { active: false }), false);
    });

    test("a removed person is gone", async () => {
      const ravi = (await listUsers()).find(
        (x) => x.email === "ravi@example.com",
      )!;
      assert.equal(await removeUser(ravi.id), true);
      assert.equal(await removeUser(ravi.id), false);
      assert.equal(await findAllowedUser("ravi@example.com"), null);
    });
  },
);
