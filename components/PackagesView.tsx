"use client";

import Link from "next/link";
import { ITEMS, SECTIONS, TIERS, fmtSize, type Val } from "@/lib/catalog";
import { inr } from "@/lib/pricing";
import { useSettingsLoaded } from "@/lib/store";

function Cell({ v }: { v: Val }) {
  if (v === false)
    return (
      <span className="font-bold text-no" aria-label="Not included">
        ✗
      </span>
    );
  if (v === true)
    return (
      <span className="font-bold text-ok" aria-label="Included">
        ✓
      </span>
    );
  return <span>{fmtSize(v)}</span>;
}

export default function PackagesView() {
  useSettingsLoaded();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-navy">Package comparison</h1>
        <Link href="/" className="btn btn-ghost">
          Home
        </Link>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#e6e0d8] bg-white">
        <table
          className="q-table min-w-[560px]"
          style={{ fontFamily: "var(--font-poppins)" }}
        >
          <thead>
            <tr>
              <th>Item</th>
              {TIERS.map((t) => (
                <th key={t.id}>
                  {t.name}
                  <div className="text-[11px] font-normal opacity-80">
                    {inr(t.price)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          {SECTIONS.map((s) => (
            <tbody key={s}>
              <tr style={{ background: "#fff" }}>
                <td
                  colSpan={4}
                  className="pt-4 text-sm font-bold uppercase text-brand"
                >
                  {s}
                </td>
              </tr>
              {ITEMS.filter((i) => i.section === s).map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.name}
                    {i.note && (
                      <div className="text-[10px] text-[#b45309]">{i.note}</div>
                    )}
                  </td>
                  {TIERS.map((t) => (
                    <td key={t.id}>
                      <Cell v={i.tiers[t.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-3 text-sm text-grey">
        Prices are quoted for 3 BHK. Sizes are width x height as printed in
        Package Details.pdf.
      </p>
    </div>
  );
}
