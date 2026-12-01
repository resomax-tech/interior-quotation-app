import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConfigured } from "@/lib/db";
import { passwordProblem } from "@/lib/password-rules";
import { requireUser } from "@/lib/session";
import {
  removeUser,
  setPassword,
  updateUser,
  wouldLeaveNoAdmin,
} from "@/lib/users";

export const runtime = "nodejs";

const Patch = z.object({
  name: z.string().trim().max(80).optional(),
  role: z.enum(["admin", "staff"]).optional(),
  active: z.boolean().optional(),
  aiDailyLimit: z.number().int().min(0).max(10000).nullable().optional(),
  /** a new temporary password */
  password: z
    .string()
    .refine((p) => !passwordProblem(p))
    .optional(),
});

const noDb = () =>
  NextResponse.json(
    { message: "The database is not set up on this server." },
    { status: 503 },
  );
const lastAdmin = () =>
  NextResponse.json(
    { message: "There must always be at least one active admin." },
    { status: 409 },
  );

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const { id } = await ctx.params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { message: "That change is not valid." },
      { status: 400 },
    );
  const { password, ...changes } = parsed.data;
  const hasChanges = Object.keys(changes).length > 0;
  if (!hasChanges && password === undefined)
    return NextResponse.json(
      { message: "There is nothing to change." },
      { status: 400 },
    );
  if (await wouldLeaveNoAdmin(id, changes)) return lastAdmin();
  let user = hasChanges ? await updateUser(id, changes) : null;
  if (password !== undefined && (user || !hasChanges))
    user = await setPassword(id, password);
  return user
    ? NextResponse.json({ user })
    : NextResponse.json({ message: "Person not found." }, { status: 404 });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const a = await requireUser(true);
  if ("error" in a) return a.error;
  if (!dbConfigured()) return noDb();
  const { id } = await ctx.params;
  if (await wouldLeaveNoAdmin(id, { active: false })) return lastAdmin();
  return (await removeUser(id))
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ message: "Person not found." }, { status: 404 });
}
