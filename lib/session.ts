import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { authConfigured, localOpenMode } from "./auth-config";
import type { Role } from "./users";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/** The person making this request, or null. In local open mode (no login set up, on a developer's machine) it is a local admin. */
export async function getUser(): Promise<SessionUser | null> {
  if (localOpenMode())
    return {
      id: "local",
      email: "local@localhost",
      name: "Local",
      role: "admin",
    };
  if (!authConfigured()) return null;
  const s = await auth();
  if (!s?.user?.id || !s.user.email) return null;
  return {
    id: s.user.id,
    email: s.user.email,
    name: s.user.name ?? s.user.email,
    role: s.user.role,
  };
}

/** For API routes: the signed-in person, or a ready-made 401 (and 403 for a non-admin when admin is required). */
export async function requireUser(
  admin = false,
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getUser();
  if (!user)
    return {
      error: NextResponse.json({ message: "Please sign in." }, { status: 401 }),
    };
  if (admin && user.role !== "admin")
    return {
      error: NextResponse.json(
        { message: "Only an admin can do this." },
        { status: 403 },
      ),
    };
  return { user };
}
