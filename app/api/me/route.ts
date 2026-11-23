import { NextResponse } from "next/server";
import { authConfigured, localOpenMode } from "@/lib/auth-config";
import { dbConfigured } from "@/lib/db";
import { getUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Who is signed in, for the little name badge in the header. `login` says whether sign-in is on at all. */
export async function GET() {
  const user = await getUser();
  return NextResponse.json(
    {
      login: authConfigured(),
      /** where quotes are saved: on the server when a database is set up and the person is allowed in, otherwise in this browser */
      storage:
        dbConfigured() && (authConfigured() || localOpenMode())
          ? "server"
          : "browser",
      user: user
        ? { name: user.name, email: user.email, role: user.role }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
