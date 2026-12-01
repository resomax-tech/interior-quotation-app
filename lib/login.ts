import { adminEmails, adminPassword } from "./auth-config";
import { clearSlot, releaseSlot, takeSlot } from "./limits";
import { hashPassword, sameSecret, verifyPassword } from "./password";
import {
  findAllowedUser,
  getUserByEmail,
  markLogin,
  setFirstPassword,
  type AppUser,
} from "./users";

/** Wrong tries allowed in each 15 minutes before sign-in pauses. */
export const TRIES = {
  /** one email from one internet address */
  pair: 8,
  /** one email from anywhere, so changing address does not help a guesser much */
  email: 30,
  /** one internet address across all emails */
  address: 60,
};
const WINDOW_MS = 15 * 60 * 1000;

export type LoginResult =
  { ok: true; user: AppUser } | { ok: false; reason: "wrong" | "locked" };

/** The caller's internet address. Vercel writes this header itself; on a developer's machine it may be missing. */
export const callerAddress = (headers: Headers) =>
  headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
  headers.get("x-real-ip") ||
  "unknown";

let decoy: Promise<string> | undefined;

/** The person these details belong to, or null. */
async function match(
  email: string,
  password: string,
): Promise<AppUser | null> {
  const u = await getUserByEmail(email);
  if (u?.passwordHash) {
    const good = await verifyPassword(password, u.passwordHash);
    return good && u.active ? u : null;
  }
  // first sign-in of an admin named in ADMIN_EMAILS: ADMIN_PASSWORD becomes their own password
  const first = adminPassword();
  if (
    first &&
    adminEmails().includes(email) &&
    sameSecret(password, first) &&
    (await findAllowedUser(email))
  )
    return setFirstPassword(email, await hashPassword(password));
  // spend the same time as a real check, so an unknown email cannot be told apart from a wrong password
  await verifyPassword(password, await (decoy ??= hashPassword("decoy-only")));
  return null;
}

/** Checks an email and password, and pauses sign-in after too many wrong tries. */
export async function checkLogin(
  email: string,
  password: string,
  address: string,
  now = Date.now(),
): Promise<LoginResult> {
  const e = email.trim().toLowerCase();
  const w = Math.floor(now / WINDOW_MS);
  const pair = `login:pair:${e}:${address}:${w}`;
  const counters: [string, number][] = [
    [pair, TRIES.pair],
    [`login:email:${e}:${w}`, TRIES.email],
    [`login:address:${address}:${w}`, TRIES.address],
  ];
  // each try is counted before the password is checked, so many tries sent together cannot slip past the limit
  const taken: string[] = [];
  for (const [key, limit] of counters) {
    if (!(await takeSlot(key, limit))) {
      for (const k of taken) await releaseSlot(k);
      return { ok: false, reason: "locked" };
    }
    taken.push(key);
  }
  const user = await match(e, password);
  if (!user) return { ok: false, reason: "wrong" };
  // a right password is not a wrong try
  await clearSlot(pair);
  for (const [key] of counters.slice(1)) await releaseSlot(key);
  await markLogin(user._id);
  return { ok: true, user };
}
