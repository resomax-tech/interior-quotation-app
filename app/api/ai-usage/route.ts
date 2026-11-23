import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { aiStatus } from "@/lib/limits";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How many plan reads this person has left today. `limit: null` means no counting (no database). */
export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  if (!dbConfigured())
    return NextResponse.json({ limit: null, used: 0, left: null });
  return NextResponse.json(await aiStatus(a.user), {
    headers: { "Cache-Control": "no-store" },
  });
}
