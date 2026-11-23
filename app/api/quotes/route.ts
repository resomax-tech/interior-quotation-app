import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { invalid, noDb, readBody } from "@/lib/api";
import { createQuote, duplicateQuote, listQuotes } from "@/lib/quotes";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The clients list: staff get their own quotes, an admin gets all. */
export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  return NextResponse.json(
    { quotes: await listQuotes(a.user), me: { role: a.user.role } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Saves a new quote (the server gives it its number), or, with `copyOf`, makes a copy of one the person may open. */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const r = await readBody(req);
  if ("error" in r) return r.error;
  const { quote, copyOf, device } = (r.body ?? {}) as {
    device?: unknown;
    quote?: unknown;
    copyOf?: unknown;
  };
  const saved =
    typeof copyOf === "string"
      ? await duplicateQuote(a.user, copyOf)
      : await createQuote(
          a.user,
          quote,
          "draft",
          typeof device === "string" ? device.slice(0, 64) : undefined,
        );
  if (!saved)
    return typeof copyOf === "string"
      ? NextResponse.json({ message: "Quotation not found." }, { status: 404 })
      : invalid();
  return NextResponse.json(saved, { status: 201 });
}
