import type { DefaultSession } from "next-auth";

type Role = "admin" | "staff";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
    checkedAt?: number;
  }
}
