"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

interface Me {
  login: boolean;
  user: { name: string; email: string; role: "admin" | "staff" } | null;
}

const ITEM = "block w-full px-4 py-2.5 text-left font-medium text-navy hover:bg-zebra";

/**
 * The account button at the top right. It opens who is signed in, Change password and Sign out (plus Staff and
 * Settings for an admin), so the header holds one button. Shows nothing when login is off, as on a developer's machine.
 */
export default function UserBadge() {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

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

  // while open, a press anywhere else or the Escape key closes it
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!me?.login || !me.user) return null;
  const { name, email, role } = me.user;
  const close = () => setOpen(false);
  return (
    <div ref={box} className="no-print relative ml-auto shrink-0 text-sm">
      <button
        type="button"
        className="btn btn-ghost !min-h-9 !gap-1.5 !px-1 !py-0 sm:!px-1.5"
        aria-expanded={open}
        aria-label={`Account: ${name}`}
        title={email}
        onClick={() => setOpen(!open)}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-navy font-semibold uppercase text-white">
          {(name || email).charAt(0)}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className={`mr-1 hidden h-3 w-3 sm:block ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M2 4.5 6 8l4-3.5" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-60 overflow-hidden rounded-xl border border-[#e6e0d8] bg-white pb-1 shadow-lg">
          <div className="border-b border-[#e6e0d8] bg-[#faf8f5] px-4 py-3">
            {name !== email && (
              <div className="truncate font-semibold text-navy">{name}</div>
            )}
            <div className="truncate text-grey" title={email}>
              {email}
            </div>
            <div className="text-xs capitalize text-grey">{role}</div>
          </div>
          {role === "admin" && (
            <>
              <Link href="/admin/users" className={ITEM} onClick={close}>
                Staff
              </Link>
              <Link href="/admin/settings" className={ITEM} onClick={close}>
                Settings
              </Link>
            </>
          )}
          <Link href="/account" className={ITEM} onClick={close}>
            Change password
          </Link>
          <button
            type="button"
            className={`${ITEM} border-t border-[#e6e0d8]`}
            onClick={() => signOut({ redirectTo: "/login" })}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
