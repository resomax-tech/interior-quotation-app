import type { DefaultSession } from "next-auth";

type Role = "admin" | "staff";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
  interface User {
    /** the person's password version at sign-in */
    pwv?: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
    checkedAt?: number;
    pwv?: number;
  }
}
