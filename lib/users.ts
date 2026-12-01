import { ObjectId } from "mongodb";
import { adminEmails } from "./auth-config";
import { getDb } from "./db";
import { hashPassword } from "./password";

export type Role = "admin" | "staff";

export interface AppUser {
  _id: ObjectId;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  /** plan reads per day for this person; missing means the default from AI_DAILY_LIMIT */
  aiDailyLimit?: number;
  createdAt: Date;
  lastLoginAt?: Date;
  /** salted scrypt hash (lib/password.ts); missing until a password is given, and then the person cannot sign in */
  passwordHash?: string;
  /** goes up with every new password, which ends the sessions started with the old one */
  passwordVersion?: number;
}

/** What is sent to the browser: the id as text, dates as text. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  aiDailyLimit: number | null;
  lastLoginAt: string | null;
  /** whether a password has been set; the password and its hash never leave the server */
  hasPassword: boolean;
}

export const toPublic = (u: AppUser): PublicUser => ({
  id: u._id.toString(),
  email: u.email,
  name: u.name,
  role: u.role,
  active: u.active,
  aiDailyLimit: u.aiDailyLimit ?? null,
  lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  hasPassword: !!u.passwordHash,
});

let indexed = false;
async function users() {
  const col = (await getDb()).collection<AppUser>("users");
  if (!indexed) {
    await col.createIndex({ email: 1 }, { unique: true });
    indexed = true;
  }
  return col;
}

const norm = (email: string) => email.trim().toLowerCase();

/**
 * The person allowed in with this email, or null. Emails in ADMIN_EMAILS are added as admins
 * the first time they appear, so the very first admin needs no manual database work.
 * This does not check a password: sign-in does that in lib/login.ts.
 */
export async function findAllowedUser(
  email: string,
  name?: string,
): Promise<AppUser | null> {
  const e = norm(email);
  const col = await users();
  let u = await col.findOne({ email: e });
  if (!u && adminEmails().includes(e)) {
    await col.updateOne(
      { email: e },
      {
        $setOnInsert: {
          email: e,
          name: name || e,
          role: "admin",
          active: true,
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    u = await col.findOne({ email: e });
  }
  if (!u || !u.active) return null;
  return u;
}

/** The record for this email, whether or not the person may sign in. */
export async function getUserByEmail(email: string): Promise<AppUser | null> {
  return (await users()).findOne({ email: norm(email) });
}

/** Saves a person's first password. Null if they already had one, so a first password can never replace it. */
export async function setFirstPassword(
  email: string,
  passwordHash: string,
): Promise<AppUser | null> {
  const col = await users();
  const r = await col.updateOne(
    { email: norm(email), passwordHash: { $exists: false } },
    { $set: { passwordHash, passwordVersion: 1 } },
  );
  return r.modifiedCount === 1 ? col.findOne({ email: norm(email) }) : null;
}

/** Gives a person a new password. Their other sessions end within a few minutes. */
export async function setPassword(
  id: string,
  password: string,
): Promise<PublicUser | null> {
  if (!ObjectId.isValid(id)) return null;
  const col = await users();
  const r = await col.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: { passwordHash: await hashPassword(password) },
      $inc: { passwordVersion: 1 },
    },
    { returnDocument: "after" },
  );
  return r ? toPublic(r) : null;
}

export async function markLogin(id: ObjectId) {
  await (
    await users()
  ).updateOne({ _id: id }, { $set: { lastLoginAt: new Date() } });
}

export async function listUsers(): Promise<PublicUser[]> {
  return (await (await users()).find().sort({ createdAt: 1 }).toArray()).map(
    toPublic,
  );
}

export async function addUser(input: {
  email: string;
  name: string;
  role: Role;
  aiDailyLimit?: number | null;
  /** their first password; without one they cannot sign in until the admin sets it */
  password?: string;
}): Promise<PublicUser> {
  const col = await users();
  const doc: Omit<AppUser, "_id"> = {
    email: norm(input.email),
    name: input.name.trim() || norm(input.email),
    role: input.role,
    active: true,
    createdAt: new Date(),
    ...(input.aiDailyLimit != null ? { aiDailyLimit: input.aiDailyLimit } : {}),
    ...(input.password
      ? {
          passwordHash: await hashPassword(input.password),
          passwordVersion: 1,
        }
      : {}),
  };
  const r = await col.insertOne(doc as AppUser);
  return toPublic({ ...doc, _id: r.insertedId });
}

export async function updateUser(
  id: string,
  patch: {
    name?: string;
    role?: Role;
    active?: boolean;
    aiDailyLimit?: number | null;
  },
): Promise<PublicUser | null> {
  if (!ObjectId.isValid(id)) return null;
  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  if (patch.name !== undefined) set.name = patch.name.trim();
  if (patch.role !== undefined) set.role = patch.role;
  if (patch.active !== undefined) set.active = patch.active;
  if (patch.aiDailyLimit === null) unset.aiDailyLimit = "";
  else if (patch.aiDailyLimit !== undefined)
    set.aiDailyLimit = patch.aiDailyLimit;
  const col = await users();
  const r = await col.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
    { returnDocument: "after" },
  );
  return r ? toPublic(r) : null;
}

export async function removeUser(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  return (
    (await (await users()).deleteOne({ _id: new ObjectId(id) }))
      .deletedCount === 1
  );
}

/** How many admins are active, so the last one cannot be removed or turned off by mistake. */
export async function activeAdminCount(): Promise<number> {
  return (await users()).countDocuments({ role: "admin", active: true });
}

export async function getUserById(id: string): Promise<AppUser | null> {
  if (!ObjectId.isValid(id)) return null;
  return (await users()).findOne({ _id: new ObjectId(id) });
}

/** True when this change (or removing the person, as `{ active: false }`) would leave the app with no active admin. */
export async function wouldLeaveNoAdmin(
  id: string,
  after: { role?: Role; active?: boolean },
): Promise<boolean> {
  const u = await getUserById(id);
  if (!u || u.role !== "admin" || !u.active) return false;
  const staysAdmin =
    (after.role ?? u.role) === "admin" && (after.active ?? u.active);
  return !staysAdmin && (await activeAdminCount()) <= 1;
}
