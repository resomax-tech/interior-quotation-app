// The staff list rules, against a real MongoDB. Skipped unless TEST_MONGODB_URI points at a throwaway database server.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../lib/db";
import {
  activeAdminCount,
  addUser,
  findAllowedUser,
  getUserByEmail,
  listUsers,
  removeUser,
  setPassword,
  updateUser,
  wouldLeaveNoAdmin,
} from "../lib/users";
import { checkLogin, TRIES } from "../lib/login";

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

    test("a person signs in only with their own password, and a new one replaces it", async () => {
      await addUser({
        email: "meena@example.com",
        name: "Meena",
        role: "staff",
        password: "first temporary one",
      });
      const ok = await checkLogin("Meena@Example.com", "first temporary one", "a1");
      assert.equal(ok.ok, true);
      assert.deepEqual(await checkLogin("meena@example.com", "wrong one here", "a1"), {
        ok: false,
        reason: "wrong",
      });
      const meena = (await listUsers()).find(
        (x) => x.email === "meena@example.com",
      )!;
      assert.equal(meena.hasPassword, true);
      assert.ok(!("passwordHash" in meena));
      await setPassword(meena.id, "second password here");
      assert.equal(
        (await getUserByEmail("meena@example.com"))?.passwordVersion,
        2,
      );
      assert.equal(
        (await checkLogin("meena@example.com", "first temporary one", "a1")).ok,
        false,
      );
      assert.equal(
        (await checkLogin("meena@example.com", "second password here", "a1")).ok,
        true,
      );
      await updateUser(meena.id, { active: false });
      assert.equal(
        (await checkLogin("meena@example.com", "second password here", "a1")).ok,
        false,
      );
    });

    test("ADMIN_PASSWORD opens only a listed admin who has no password yet", async () => {
      process.env.ADMIN_PASSWORD = "the first admin password";
      // a stranger cannot use it, and is not added
      assert.equal(
        (await checkLogin("x@example.com", "the first admin password", "b1")).ok,
        false,
      );
      assert.equal(await getUserByEmail("x@example.com"), null);
      // a wrong password adds nobody either
      assert.equal(
        (await checkLogin("new@example.com", "not the password", "b1")).ok,
        false,
      );
      const boss = await checkLogin(
        "boss@example.com",
        "the first admin password",
        "b1",
      );
      assert.equal(boss.ok, true);
      const id = (await getUserByEmail("boss@example.com"))!._id.toString();
      await setPassword(id, "my own long password");
      assert.equal(
        (await checkLogin("boss@example.com", "the first admin password", "b1"))
          .ok,
        false,
      );
      delete process.env.ADMIN_PASSWORD;
    });

    test("too many wrong tries pause sign-in, even for the right password", async () => {
      await addUser({
        email: "lock@example.com",
        name: "Lock",
        role: "staff",
        password: "the right password",
      });
      const now = Date.UTC(2026, 0, 1);
      for (let i = 0; i < TRIES.pair; i++)
        await checkLogin("lock@example.com", "guess number " + i, "c1", now);
      assert.deepEqual(
        await checkLogin("lock@example.com", "the right password", "c1", now),
        { ok: false, reason: "locked" },
      );
      // someone at another address is not paused, and the pause ends with the 15 minutes
      assert.equal(
        (await checkLogin("lock@example.com", "the right password", "c2", now))
          .ok,
        true,
      );
      assert.equal(
        (
          await checkLogin(
            "lock@example.com",
            "the right password",
            "c1",
            now + 15 * 60 * 1000,
          )
        ).ok,
        true,
      );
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
