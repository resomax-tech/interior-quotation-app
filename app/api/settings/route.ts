import { NextResponse } from "next/server";
import { noDb } from "@/lib/api";
import { dbConfigured } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { defaultSettings, getSettings, saveSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The prices, GST and terms new quotations start from. Everyone signed in reads them; only an admin changes them. */
export async function GET() {
  const a = await requireUser();
  if ("error" in a) return a.error;
  return NextResponse.json(dbConfigured() ? await getSettings() : defaultSettings(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(req: Request) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const s = await saveSettings(await req.json().catch(() => null), a.user.name);
  if (!s)
    return NextResponse.json(
      { message: "Please check the prices, GST (0 to 100) and terms." },
      { status: 400 },
    );
  return NextResponse.json(s);
}
