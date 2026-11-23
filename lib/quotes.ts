import { ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { getDb } from "./db";
import { computeTotals } from "./pricing";
import type { Quote } from "./types";

/** Who is asking. Staff only ever touch quotes they created; an admin touches all. */
export interface Viewer {
  id: string;
  name: string;
  role: "admin" | "staff";
}

export type QuoteStatus = "draft" | "issued" | "accepted" | "lost";
export const STATUSES: QuoteStatus[] = ["draft", "issued", "accepted", "lost"];

/** A saved quote must stay well under the 4.5 MB request limit of the live host. */
export const MAX_QUOTE_BYTES = 4_000_000;

interface QuoteDoc {
  _id: ObjectId;
  ref: string;
  ownerId: string;
  ownerName: string;
  clientName: string;
  project: string;
  phone: string;
  tier: string;
  rooms: number;
  total: number;
  rev: string;
  date: string;
  status: QuoteStatus;
  /** the whole quote, without the cloud fields */
  data: Omit<Quote, "cloudId" | "version">;
  /** which browser made the last save, so a conflict with one's own earlier save is not mistaken for another person's change */
  savedBy?: string;
  /** bumped on every save, so two people saving the same quote cannot silently overwrite each other */
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** One line of the clients list. */
export interface QuoteRow {
  id: string;
  ref: string;
  ownerName: string;
  clientName: string;
  project: string;
  phone: string;
  tier: string;
  rooms: number;
  total: number;
  rev: string;
  date: string;
  status: QuoteStatus;
  version: number;
  updatedAt: string;
}

const rowOf = (d: Omit<QuoteDoc, "data">): QuoteRow => ({
  id: d._id.toString(),
  ref: d.ref,
  ownerName: d.ownerName,
  clientName: d.clientName,
  project: d.project,
  phone: d.phone,
  tier: d.tier,
  rooms: d.rooms,
  total: d.total,
  rev: d.rev,
  date: d.date,
  status: d.status,
  version: d.version,
  updatedAt: d.updatedAt.toISOString(),
});

/** Shallow check of what the browser sends. The room details are trusted as they are (only staff can save), but the main fields must have the right type. */
const QuoteShape = z.looseObject({
  ref: z.string().max(60),
  rev: z.string().max(20),
  date: z.string().max(20),
  client: z.looseObject({
    name: z.string().max(200),
    phone: z.string().max(60),
    email: z.string().max(200),
    project: z.string().max(300),
    address: z.string().max(1000),
    flat: z.string().max(60),
  }),
  tier: z.enum(["gold", "diamond", "platinum"]),
  price: z.number().finite(),
  extras: z.array(z.looseObject({ amount: z.number().finite() })).max(100),
  discount: z.number().finite(),
  gstPct: z.number().finite(),
  rooms: z.array(z.looseObject({ id: z.string().max(60) })).max(80),
  terms: z.string().max(20000),
});

export type SaveInput = z.infer<typeof QuoteShape> & Partial<Quote>;

/** The quote as it should be stored, or null if it is not a quote or is too big. Cloud fields are dropped: the server decides those. */
export function cleanQuote(
  raw: unknown,
): Omit<Quote, "cloudId" | "version"> | null {
  const p = QuoteShape.safeParse(raw);
  if (!p.success) return null;
  const {
    cloudId: _c,
    version: _v,
    ...rest
  } = p.data as Record<string, unknown>;
  void _c;
  void _v;
  // through JSON so that empty (undefined) fields are dropped: the database would store them as null
  const text = JSON.stringify(rest);
  if (text.length > MAX_QUOTE_BYTES) return null;
  return JSON.parse(text) as Omit<Quote, "cloudId" | "version">;
}

let indexed = false;
async function col() {
  const c = (await getDb()).collection<QuoteDoc>("quotes");
  if (!indexed) {
    await Promise.all([
      c.createIndex({ ref: 1 }, { unique: true }),
      c.createIndex({ ownerId: 1, updatedAt: -1 }),
      c.createIndex({ updatedAt: -1 }),
    ]);
    indexed = true;
  }
  return c;
}

/** Staff see only their own quotes; admins see all. Every read and write goes through this. */
const scope = (v: Viewer): Filter<QuoteDoc> =>
  v.role === "admin" ? {} : { ownerId: v.id };

const oid = (id: string) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

/** The next quote number for this year, ITV-2026-0001, from a counter in the database so two people never get the same one. */
async function nextRef(year = new Date().getFullYear()): Promise<string> {
  const counters = (await getDb()).collection<{ _id: string; seq: number }>(
    "counters",
  );
  const r = await counters.findOneAndUpdate(
    { _id: `quote-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `ITV-${year}-${String(r?.seq ?? 1).padStart(4, "0")}`;
}

const summary = (q: Omit<Quote, "cloudId" | "version">) => ({
  clientName: q.client.name,
  project: q.client.project,
  phone: q.client.phone,
  tier: q.tier,
  rooms: q.rooms.length,
  total: computeTotals(q).total,
  rev: q.rev,
  date: q.date,
});

export interface Saved {
  id: string;
  ref: string;
  version: number;
  updatedAt: string;
}

/** Saves a new quote under the next quote number. Returns null if the quote is not valid. */
export async function createQuote(
  v: Viewer,
  raw: unknown,
  status: QuoteStatus = "draft",
  device?: string,
): Promise<Saved | null> {
  const q = cleanQuote(raw);
  if (!q) return null;
  const ref = await nextRef();
  const now = new Date();
  const doc: Omit<QuoteDoc, "_id"> = {
    ref,
    ownerId: v.id,
    ownerName: v.name,
    status,
    ...(device ? { savedBy: device } : {}),
    data: { ...q, ref },
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...summary(q),
  };
  const r = await (await col()).insertOne(doc as QuoteDoc);
  return {
    id: r.insertedId.toString(),
    ref,
    version: 1,
    updatedAt: now.toISOString(),
  };
}

export async function listQuotes(v: Viewer): Promise<QuoteRow[]> {
  const docs = await (
    await col()
  )
    .find(scope(v), { projection: { data: 0 } })
    .sort({ updatedAt: -1 })
    .limit(1000)
    .toArray();
  return docs.map(rowOf);
}

export interface Opened {
  id: string;
  ref: string;
  status: QuoteStatus;
  version: number;
  ownerName: string;
  quote: Quote;
}

export async function getQuote(v: Viewer, id: string): Promise<Opened | null> {
  const _id = oid(id);
  if (!_id) return null;
  const d = await (await col()).findOne({ _id, ...scope(v) });
  if (!d) return null;
  return {
    id: d._id.toString(),
    ref: d.ref,
    status: d.status,
    version: d.version,
    ownerName: d.ownerName,
    quote: {
      ...d.data,
      ref: d.ref,
      cloudId: d._id.toString(),
      version: d.version,
    },
  };
}

export type SaveResult =
  | ({ ok: true } & Saved)
  | {
      ok: false;
      reason: "invalid" | "notfound" | "conflict";
      latestVersion?: number;
      latestSavedBy?: string;
    };

/**
 * Saves changes to a quote. `baseVersion` is the version the browser's copy was based on; if someone saved in between, the save is refused
 * (`conflict`) unless `force` is set, which keeps the browser's copy and replaces theirs.
 */
export async function saveQuote(
  v: Viewer,
  id: string,
  raw: unknown,
  baseVersion: number,
  force = false,
  device?: string,
): Promise<SaveResult> {
  const _id = oid(id);
  const q = cleanQuote(raw);
  if (!_id) return { ok: false, reason: "notfound" };
  if (!q) return { ok: false, reason: "invalid" };
  const c = await col();
  const cur = await c.findOne(
    { _id, ...scope(v) },
    { projection: { data: 0 } },
  );
  if (!cur) return { ok: false, reason: "notfound" };
  if (!force && cur.version !== baseVersion)
    return {
      ok: false,
      reason: "conflict",
      latestVersion: cur.version,
      ...(cur.savedBy ? { latestSavedBy: cur.savedBy } : {}),
    };
  const now = new Date();
  // compare-and-set on the version, so two saves at the same moment cannot both win
  const r = await c.updateOne(
    { _id, ...scope(v), version: cur.version },
    {
      $set: {
        data: { ...q, ref: cur.ref },
        ...summary(q),
        updatedAt: now,
        ...(device ? { savedBy: device } : {}),
      },
      $inc: { version: 1 },
    },
  );
  if (r.matchedCount !== 1)
    return { ok: false, reason: "conflict", latestVersion: cur.version + 1 };
  return {
    ok: true,
    id,
    ref: cur.ref,
    version: cur.version + 1,
    updatedAt: now.toISOString(),
  };
}

export async function setStatus(
  v: Viewer,
  id: string,
  status: QuoteStatus,
): Promise<boolean> {
  const _id = oid(id);
  if (!_id || !STATUSES.includes(status)) return false;
  return (
    (await (await col()).updateOne({ _id, ...scope(v) }, { $set: { status } }))
      .matchedCount === 1
  );
}

export async function removeQuote(v: Viewer, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  return (
    (await (await col()).deleteOne({ _id, ...scope(v) })).deletedCount === 1
  );
}

/** A new quote (new number, revision A, today's date) with the same content as one the viewer may open. */
export async function duplicateQuote(
  v: Viewer,
  id: string,
): Promise<Saved | null> {
  const src = await getQuote(v, id);
  if (!src) return null;
  const { cloudId: _c, version: _v, ...rest } = src.quote;
  void _c;
  void _v;
  const copy = {
    ...rest,
    rev: "A",
    date: new Date().toISOString().slice(0, 10),
    revisions: undefined,
    client: {
      ...rest.client,
      name: rest.client.name ? `${rest.client.name} (copy)` : "",
    },
  };
  return createQuote(v, copy);
}
