import { NextResponse } from "next/server";
import { authConfigured } from "@/lib/auth-config";
import { dbConfigured, getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public on purpose, for uptime checks. Says whether the pieces are set up and the database answers; nothing about people or quotes. */
export async function GET() {
  let database: "ok" | "not set up" | "unreachable" = "not set up";
  if (dbConfigured()) {
    try {
      await (await getDb()).command({ ping: 1 });
      database = "ok";
    } catch {
      database = "unreachable";
    }
  }
  const ok =
    database === "ok" ||
    (database === "not set up" && process.env.NODE_ENV !== "production");
  return NextResponse.json(
    { ok, database, login: authConfigured() ? "set up" : "not set up" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
