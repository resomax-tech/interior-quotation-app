import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { PASSWORD_MAX } from "./password-rules";

/** Passwords are never stored. Only a salted scrypt hash is, written as scrypt$N$r$p$salt$hash. */
const COST = { N: 2 ** 15, r: 8, p: 3 };
const KEY_BYTES = 32;

function derive(
  password: string,
  salt: Buffer,
  cost: typeof COST,
): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_BYTES,
      { ...cost, maxmem: 256 * cost.N * cost.r },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return [
    "scrypt",
    COST.N,
    COST.r,
    COST.p,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

/** True when the password matches the stored hash. Anything that is not one of our hashes never matches. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  if (password.length > PASSWORD_MAX) return false;
  const [kind, N, r, p, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  if (want.length !== KEY_BYTES) return false;
  try {
    const got = await derive(password, Buffer.from(salt, "base64"), {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    });
    return timingSafeEqual(got, want);
  } catch {
    return false; // numbers scrypt cannot use
  }
}

/** Compares two secrets in the same time whether they match or not. */
export function sameSecret(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}
