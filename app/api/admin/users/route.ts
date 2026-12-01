import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConfigured } from "@/lib/db";
import { PASSWORD_MIN, passwordProblem } from "@/lib/password-rules";
import { requireUser } from "@/lib/session";
import { addUser, listUsers } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noDb = () =>
  NextResponse.json(
    { message: "The database is not set up on this server." },
    { status: 503 },
  );

export async function GET() {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  return NextResponse.json(
    { users: await listUsers() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const Add = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().max(80).default(""),
  role: z.enum(["admin", "staff"]).default("staff"),
  aiDailyLimit: z.number().int().min(0).max(10000).nullable().optional(),
  password: z.string().refine((p) => !passwordProblem(p)),
});

export async function POST(req: Request) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const parsed = Add.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      {
        message: parsed.error.issues.some((i) => i.path[0] === "password")
          ? `Please give a temporary password of at least ${PASSWORD_MIN} characters, not just a few repeated.`
          : "Please give a valid email address.",
      },
      { status: 400 },
    );
  try {
    return NextResponse.json(
      { user: await addUser(parsed.data) },
      { status: 201 },
    );
  } catch (e) {
    if ((e as { code?: number }).code === 11000)
      return NextResponse.json(
        { message: "That email is already on the list." },
        { status: 409 },
      );
    throw e;
  }
}
