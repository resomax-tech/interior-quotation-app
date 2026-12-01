"use client";

import { useQuote } from "@/lib/store";

/** Whether the client sees revisions: the letter beside the quotation number, the notes and the list of changes. Off unless someone turns it on. */
export default function HistorySwitch() {
  const { q, update } = useQuote();
  if (!q) return null;
  const on = !!q.showHistory;
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={on}
        onChange={(e) => {
          const showHistory = e.target.checked;
          update((cur) => ({ ...cur, showHistory }));
        }}
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-11 shrink-0 rounded-full bg-[#c9c3ba] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
      />
      <span className="font-medium text-navy">
        Show revision history to the client
      </span>
      <span className="text-grey">{on ? "Shown" : "Hidden"}</span>
    </label>
  );
}
