import { NextResponse } from "next/server";
import { z } from "zod";
import { invalid, noDb, readBody } from "@/lib/api";
import { dbConfigured } from "@/lib/db";
import {
  STATUSES,
  getQuote,
  removeQuote,
  saveQuote,
  setStatus,
} from "@/lib/quotes";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const notFound = () =>
  NextResponse.json({ message: "Quotation not found." }, { status: 404 });

export async function GET(_req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const q = await getQuote(a.user, (await ctx.params).id);
  return q
    ? NextResponse.json(q, { headers: { "Cache-Control": "no-store" } })
    : notFound();
}

/** Saves changes. `version` is what the browser's copy was based on; if someone else saved since, the answer is 409 with the latest version. */
export async function PUT(req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const r = await readBody(req);
  if ("error" in r) return r.error;
  const { quote, version, force, device } = (r.body ?? {}) as {
    device?: unknown;
    quote?: unknown;
    version?: unknown;
    force?: unknown;
  };
  if (typeof version !== "number" || !Number.isInteger(version))
    return invalid();
  const res = await saveQuote(
    a.user,
    (await ctx.params).id,
    quote,
    version,
    force === true,
    typeof device === "string" ? device.slice(0, 64) : undefined,
  );
  if (res.ok)
    return NextResponse.json({
      id: res.id,
      ref: res.ref,
      version: res.version,
      updatedAt: res.updatedAt,
    });
  if (res.reason === "notfound") return notFound();
  if (res.reason === "conflict")
    return NextResponse.json(
      {
        message: "This quotation was changed elsewhere.",
        latestVersion: res.latestVersion,
        latestSavedBy: res.latestSavedBy,
      },
      { status: 409 },
    );
  return invalid();
}

const Patch = z.object({ status: z.enum(STATUSES as [string, ...string[]]) });

export async function PATCH(req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const p = Patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return invalid();
  return (await setStatus(
    a.user,
    (await ctx.params).id,
    p.data.status as (typeof STATUSES)[number],
  ))
    ? NextResponse.json({ ok: true })
    : notFound();
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  return (await removeQuote(a.user, (await ctx.params).id))
    ? NextResponse.json({ ok: true })
    : notFound();
}
