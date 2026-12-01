// Password rules and hashing. Needs no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, sameSecret, verifyPassword } from "../lib/password";
import { PASSWORD_MAX, passwordProblem } from "../lib/password-rules";
import { callerAddress } from "../lib/login";
import { adminPassword, authConfigured } from "../lib/auth-config";

test("only the right password matches its hash, and the password is not inside the hash", async () => {
  const h = await hashPassword("correct horse battery");
  assert.match(h, /^scrypt\$32768\$8\$3\$/);
  assert.ok(!h.includes("correct"));
  assert.equal(await verifyPassword("correct horse battery", h), true);
  assert.equal(await verifyPassword("correct horse batterz", h), false);
  assert.equal(await verifyPassword("", h), false);
});

test("the same password gives a different hash each time", async () => {
  assert.notEqual(
    await hashPassword("correct horse battery"),
    await hashPassword("correct horse battery"),
  );
});

test("something that is not our hash never matches", async () => {
  for (const bad of ["", "plain", "scrypt$0$0$0$aa$aa", "scrypt$32768$8$3$$"])
    assert.equal(await verifyPassword("plain", bad), false);
  const h = await hashPassword("correct horse battery");
  assert.equal(
    await verifyPassword("correct horse battery", h.slice(0, -8)),
    false,
  );
});

test("a huge password is refused without being hashed", async () => {
  const h = await hashPassword("correct horse battery");
  assert.equal(await verifyPassword("x".repeat(PASSWORD_MAX + 1), h), false);
});

test("short, huge and repetitive passwords are not allowed", () => {
  assert.notEqual(passwordProblem("short12"), null);
  assert.equal(passwordProblem("eight-ok"), null);
  assert.notEqual(passwordProblem("aaaaaaaaaaaa"), null);
  assert.notEqual(passwordProblem("ab".repeat(PASSWORD_MAX)), null);
  assert.equal(passwordProblem("a good long one"), null);
});

test("secrets are compared exactly", () => {
  assert.equal(sameSecret("abc", "abc"), true);
  assert.equal(sameSecret("abc", "abd"), false);
  assert.equal(sameSecret("abc", "abcd"), false);
});

test("the caller's address is the first one the server was told", () => {
  assert.equal(
    callerAddress(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })),
    "1.2.3.4",
  );
  assert.equal(callerAddress(new Headers({ "x-real-ip": "5.6.7.8" })), "5.6.7.8");
  assert.equal(callerAddress(new Headers()), "unknown");
});

test("sign-in needs only a secret and a database, and a short ADMIN_PASSWORD is ignored", () => {
  const before = { ...process.env };
  try {
    delete process.env.AUTH_SECRET;
    process.env.MONGODB_URI = "mongodb://example.test";
    assert.equal(authConfigured(), false);
    process.env.AUTH_SECRET = "s";
    assert.equal(authConfigured(), true);
    process.env.ADMIN_PASSWORD = "short";
    const warn = console.warn;
    console.warn = () => {};
    assert.equal(adminPassword(), "");
    console.warn = warn;
    process.env.ADMIN_PASSWORD = "long enough password";
    assert.equal(adminPassword(), "long enough password");
  } finally {
    for (const k of ["AUTH_SECRET", "MONGODB_URI", "ADMIN_PASSWORD"])
      if (before[k] === undefined) delete process.env[k];
      else process.env[k] = before[k];
  }
});
