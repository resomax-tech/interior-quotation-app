import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { callerAddress, checkLogin } from "@/lib/login";
import { PASSWORD_MAX } from "@/lib/password-rules";
import { findAllowedUser } from "@/lib/users";

/** How often a signed-in person is checked against the staff list again, so removing someone takes effect within minutes. */
const RECHECK_MS = 5 * 60 * 1000;

class TooManyTries extends CredentialsSignin {
  code = "locked";
}

const Fields = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  password: z.string().min(1).max(PASSWORD_MAX),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    /** Email and password. Only people on the staff list (or in ADMIN_EMAILS) get in. */
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const f = Fields.safeParse(raw);
        if (!f.success) return null;
        const r = await checkLogin(
          f.data.email,
          f.data.password,
          callerAddress(request.headers),
        );
        if (!r.ok) {
          if (r.reason === "locked") throw new TooManyTries();
          return null;
        }
        return {
          id: r.user._id.toString(),
          email: r.user.email,
          name: r.user.name,
          pwv: r.user.passwordVersion ?? 0,
        };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async jwt({ token, user }) {
      if (!token.email) return null;
      if (user) token.pwv = user.pwv; // the password this session was started with
      if (
        !token.uid ||
        !token.checkedAt ||
        Date.now() - token.checkedAt > RECHECK_MS
      ) {
        let u = null;
        try {
          u = await findAllowedUser(token.email);
        } catch {
          // the database could not be reached: keep a person who was checked recently, otherwise end the session
          return token.checkedAt &&
            Date.now() - token.checkedAt < 60 * 60 * 1000
            ? token
            : null;
        }
        if (!u) return null; // removed or turned off: the session ends
        if ((u.passwordVersion ?? 0) !== (token.pwv ?? 0)) return null; // the password was changed
        token.uid = u._id.toString();
        token.role = u.role;
        token.checkedAt = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.role = token.role ?? "staff";
      }
      return session;
    },
  },
});
