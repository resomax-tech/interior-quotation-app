import { NextResponse } from "next/server";
import { MAX_QUOTE_BYTES } from "./quotes";

export const noDb = () =>
  NextResponse.json(
    { message: "The database is not set up on this server." },
    { status: 503 },
  );
export const tooBig = () =>
  NextResponse.json(
    {
      message:
        "This quotation is too large to save. Use a smaller plan picture.",
    },
    { status: 413 },
  );
export const invalid = () =>
  NextResponse.json(
    { message: "That is not a valid quotation." },
    { status: 400 },
  );

/** Reads the JSON body, refusing anything over the size a saved quote may have (plus a little room for the wrapper). */
export async function readBody(
  req: Request,
): Promise<{ body: unknown } | { error: NextResponse }> {
  const text = await req.text();
  if (text.length > MAX_QUOTE_BYTES + 10_000) return { error: tooBig() };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: invalid() };
  }
}
