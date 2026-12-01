"use client";

import UserBadge from "./UserBadge";
import Calculator from "./Calculator";
import { SaveBadge, SaveBanner } from "./SaveStatus";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { tierById } from "@/lib/catalog";
import { computeTotals, inr } from "@/lib/pricing";
import { useQuote } from "@/lib/store";
import Logo from "./Logo";

const TABS = [
  { href: "/quote", label: "1 Details" },
  { href: "/quote/plan", label: "2 Plan" },
  { href: "/quote/rooms", label: "3 Rooms" },
  { href: "/quote/place", label: "4 Units" },
  { href: "/quote/print", label: "5 Quotation" },
  { href: "/quote/revisions", label: "Revisions" },
  { href: "/quote/checks", label: "Internal" },
];

export default function QuoteShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();
  const { q } = useQuote();
  const total = q ? computeTotals(q).total : 0;
  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-20 border-b border-[#e6e0d8] bg-white/95 backdrop-blur">
        {/* below the lg width the steps take a second row; RoomTabs sticks just under it */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 lg:flex-nowrap">
          <Link href="/" className="shrink-0">
            <Logo className="h-8 w-auto shrink-0" />
          </Link>
          <nav
            className="no-scrollbar order-last flex w-full min-w-0 gap-1 overflow-x-auto lg:order-none lg:w-auto lg:flex-1"
            aria-label="Quote steps"
          >
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                aria-current={path === t.href ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium ${path === t.href ? "bg-navy text-white" : "text-grey hover:bg-zebra"}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Calculator />
            <SaveBadge />
            {q && (
              <div className="hidden shrink-0 text-right text-xs leading-tight text-grey sm:block">
                {tierById(q.tier).name}
                <div className="text-sm font-semibold text-navy">
                  {inr(total)}
                </div>
              </div>
            )}
            <UserBadge />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <SaveBanner />
        {q ? children : <p className="text-grey">Loading…</p>}
      </main>
    </div>
  );
}

export function Card({
  title,
  children,
  right,
}: {
  title?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section className="mb-5 rounded-2xl border border-[#e6e0d8] bg-white p-4 sm:p-5">
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-navy">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-grey">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-grey">{hint}</span>}
    </label>
  );
}

export function Num({
  value,
  onChange,
  step = 0.5,
  min = 0,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <input
      className="field"
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      value={value === 0 ? "" : value}
      placeholder="0"
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
    />
  );
}
