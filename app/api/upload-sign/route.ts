import { NextResponse } from "next/server";
import { signUpload } from "@/lib/cloudinary";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Gives a signed person a short-lived permission to upload one plan picture to Cloudinary. */
export async function POST(req: Request) {
  const a = await requireUser();
  if ("error" in a) return a.error;
  const body = (await req.json().catch(() => ({}))) as {
    client?: unknown;
    date?: unknown;
    rev?: unknown;
  };
  const s = signUpload(body);
  if (!s)
    return NextResponse.json(
      { message: "Picture storage is not set up on this server." },
      { status: 503 },
    );
  return NextResponse.json(s, { headers: { "Cache-Control": "no-store" } });
}
