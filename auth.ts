import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { findAllowedUser } from "@/lib/users";

/** How often a signed-in person is checked against the staff list again, so removing someone takes effect within minutes. */
const RECHECK_MS = 5 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    /** Only Google accounts on the staff list (or in ADMIN_EMAILS) get in. */
    async signIn({ profile }) {
      if (!profile?.email || profile.email_verified !== true) return false;
      try {
        return !!(await findAllowedUser(
          profile.email,
          profile.name ?? undefined,
          true,
        ));
      } catch {
        return false;
      }
    },
    async jwt({ token }) {
      if (!token.email) return null;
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
