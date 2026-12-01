import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { auth } from "@/auth";
import { authConfigured, localOpenMode } from "@/lib/auth-config";

/**
 * Everyone must be signed in, except for the login page, the sign-in handler, the health check, static files, and
 * the print page: the PDF maker opens it without a sign-in. It only shows the quotation handed to it in that
 * browser, and reads nothing from the server.
 */
const guarded = auth((req) => {
  const { pathname } = req.nextUrl;
  if (req.auth?.user) {
    const adminArea =
      pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
    if (adminArea && req.auth.user.role !== "admin") {
      return pathname.startsWith("/api/")
        ? NextResponse.json(
            { message: "Only an admin can do this." },
            { status: 403 },
          )
        : NextResponse.redirect(new URL("/", req.nextUrl));
    }
    return NextResponse.next();
  }
  if (pathname.startsWith("/api/"))
    return NextResponse.json({ message: "Please sign in." }, { status: 401 });
  const login = new URL("/login", req.nextUrl);
  if (pathname !== "/") login.searchParams.set("from", pathname);
  return NextResponse.redirect(login);
});

export function proxy(req: NextRequest, evt: NextFetchEvent) {
  if (localOpenMode()) return NextResponse.next();
  if (!authConfigured()) {
    // a live site without login settings must stay closed, not open
    const msg =
      "Login is not set up on this server yet. The administrator needs to add the login settings.";
    return req.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ message: msg }, { status: 503 })
      : new NextResponse(msg, {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
  }
  if (req.nextUrl.pathname === "/quote/print") return NextResponse.next();
  return (
    guarded as unknown as (
      r: NextRequest,
      e: NextFetchEvent,
    ) => Response | Promise<Response>
  )(req, evt);
}

export const config = {
  // not: the sign-in handler, the health check, the login page, and files with an extension (images, fonts, icons)
  matcher: ["/((?!api/auth|api/health|login|_next|.*\\..*).*)"],
};
