import { getDb } from "./db";
import { getUserById } from "./users";

interface Slot {
  _id: string;
  count: number;
  at: Date;
}
async function slots() {
  return (await getDb()).collection<Slot>("usage");
}

/** The calendar day in India, so the daily limit resets at midnight there. */
export const dayKey = (now = new Date()) =>
  new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** Takes one use from a counter, only if it is still under `limit`. Safe when many requests arrive together. */
export async function takeSlot(key: string, limit: number): Promise<boolean> {
  if (!(limit > 0)) return false; // an upsert below would otherwise create the counter at 1
  try {
    await (
      await slots()
    ).updateOne(
      { _id: key, count: { $lt: limit } },
      { $inc: { count: 1 }, $setOnInsert: { at: new Date() } },
      { upsert: true },
    );
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return false; // the counter exists and is full
    throw e;
  }
}

/** Gives a use back, for a request that failed before doing the work. */
export async function releaseSlot(key: string) {
  await (
    await slots()
  ).updateOne({ _id: key, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

/** Sets a counter back to nothing. */
export async function clearSlot(key: string) {
  await (await slots()).deleteOne({ _id: key });
}

export async function usedSlots(key: string): Promise<number> {
  return (await (await slots()).findOne({ _id: key }))?.count ?? 0;
}

const envInt = (name: string, fallback: number | null) => {
  const n = Number(process.env[name]);
  return process.env[name] && Number.isInteger(n) && n >= 0 ? n : fallback;
};

export interface Who {
  id: string;
}

/** A person's daily limit of plan reads: their own if the admin set one, otherwise AI_DAILY_LIMIT (10 if not set). */
export async function dailyLimit(who: Who): Promise<number> {
  const u = await getUserById(who.id).catch(() => null);
  return u?.aiDailyLimit ?? envInt("AI_DAILY_LIMIT", 10) ?? 10;
}

export interface AiStatus {
  limit: number;
  used: number;
  left: number;
}

export async function aiStatus(who: Who, now = new Date()): Promise<AiStatus> {
  const limit = await dailyLimit(who);
  const used = await usedSlots(`ai:${who.id}:${dayKey(now)}`);
  return { limit, used, left: Math.max(0, limit - used) };
}

export type AiTake =
  | { ok: true; release: () => Promise<void> }
  | { ok: false; reason: "daily" | "monthly"; limit: number };

/** Reserves one plan read for this person: the daily limit, and the optional overall AI_MONTHLY_LIMIT. */
export async function takeAiRead(who: Who, now = new Date()): Promise<AiTake> {
  const monthLimit = envInt("AI_MONTHLY_LIMIT", null);
  const monthKey = `ai:month:${dayKey(now).slice(0, 7)}`;
  const dayLimit = await dailyLimit(who);
  const dKey = `ai:${who.id}:${dayKey(now)}`;
  if (monthLimit !== null && !(await takeSlot(monthKey, monthLimit)))
    return { ok: false, reason: "monthly", limit: monthLimit };
  if (!(await takeSlot(dKey, dayLimit))) {
    if (monthLimit !== null) await releaseSlot(monthKey);
    return { ok: false, reason: "daily", limit: dayLimit };
  }
  return {
    ok: true,
    release: async () => {
      await releaseSlot(dKey);
      if (monthLimit !== null) await releaseSlot(monthKey);
    },
  };
}

/** One line per plan read: who, which model, how many tokens. */
export async function logAiRead(entry: {
  userId: string;
  name: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  ok: boolean;
}) {
  await (
    await getDb()
  )
    .collection("aiLog")
    .insertOne({ ...entry, at: new Date() });
}
