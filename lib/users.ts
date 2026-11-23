import { ObjectId } from "mongodb";
import { adminEmails } from "./auth-config";
import { getDb } from "./db";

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
}

export const toPublic = (u: AppUser): PublicUser => ({
  id: u._id.toString(),
  email: u.email,
  name: u.name,
  role: u.role,
  active: u.active,
  aiDailyLimit: u.aiDailyLimit ?? null,
  lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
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
 * The person allowed to sign in with this email, or null. Emails in ADMIN_EMAILS are added as admins
 * the first time they appear, so the very first admin needs no manual database work.
 */
export async function findAllowedUser(
  email: string,
  name?: string,
  markLogin = false,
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
  if (markLogin)
    await col.updateOne(
      { _id: u._id },
      {
        $set: {
          lastLoginAt: new Date(),
          ...(name && u.name === u.email ? { name } : {}),
        },
      },
    );
  return u;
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
}): Promise<PublicUser> {
  const col = await users();
  const doc: Omit<AppUser, "_id"> = {
    email: norm(input.email),
    name: input.name.trim() || norm(input.email),
    role: input.role,
    active: true,
    createdAt: new Date(),
    ...(input.aiDailyLimit != null ? { aiDailyLimit: input.aiDailyLimit } : {}),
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
