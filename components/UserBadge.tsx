"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";

interface Me {
  login: boolean;
  user: { name: string; email: string; role: "admin" | "staff" } | null;
}

/** Who is signed in, with Sign out (and the Staff page for an admin). Shows nothing when login is off, as on a developer's machine. */
export default function UserBadge() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
      .then((m) => live && setMe(m))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!me?.login || !me.user) return null;
  return (
    <div className="no-print flex items-center gap-2 text-sm">
      <span className="hidden text-grey sm:inline">
        {me.user.name}
        {me.user.role === "admin" ? " · admin" : ""}
      </span>
      {me.user.role === "admin" && (
        <Link
          href="/admin/users"
          className="btn btn-ghost !min-h-9 !px-3 text-sm"
        >
          Staff
        </Link>
      )}
      {me.user?.role === "admin" && (
        <Link
          href="/admin/settings"
          className="btn btn-ghost !min-h-9 !px-3 text-sm"
        >
          Settings
        </Link>
      )}
      <button
        className="btn btn-ghost !min-h-9 !px-3 text-sm"
        onClick={() => signOut({ redirectTo: "/login" })}
      >
        Sign out
      </button>
    </div>
  );
}
