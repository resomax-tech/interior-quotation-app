"use client";

import { keepMine, loadLatest, saveAsNew, useSync } from "@/lib/store";

/** Small "Saved" note for the header. */
export function SaveBadge() {
  const s = useSync();
  if (s.mode === "unknown") return null;
  const label =
    s.mode === "browser"
      ? "Not saved: no database"
      : s.state === "saving"
        ? "Saving…"
        : s.state === "saved"
          ? "Saved"
          : s.state === "error"
            ? "Not saved"
            : "Not saved";
  const bad =
    s.mode === "browser" ||
    s.state === "error" ||
    s.state === "conflict" ||
    s.state === "gone";
  return (
    <span
      role="status"
      title={s.message || undefined}
      className={`shrink-0 whitespace-nowrap text-xs ${bad ? "font-semibold text-red-700" : "text-grey"}`}
    >
      {label}
    </span>
  );
}

/** Shown above the page when a save needs the person to choose, or cannot go through. */
export function SaveBanner() {
  const s = useSync();
  if (s.mode === "unknown" || !s.message) return null;
  const btn =
    "rounded-full border border-current px-3 py-1.5 text-sm font-medium";
  return (
    <div
      role="alert"
      className="no-print mb-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
    >
      <p className="font-medium">{s.message}</p>
      {s.state === "conflict" && (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={btn} onClick={keepMine}>
              Save my version
            </button>
            <button className={btn} onClick={() => void loadLatest()}>
              Use the saved version
            </button>
          </div>
          <p className="mt-2 text-xs">
            <strong>Save my version</strong> keeps what you see on this screen
            and replaces the saved one. <strong>Use the saved version</strong>{" "}
            throws away what you changed here and shows the saved one.
          </p>
        </>
      )}
      {s.state === "gone" && (
        <div className="mt-2">
          <button className={btn} onClick={saveAsNew}>
            Save this as a new quotation
          </button>
        </div>
      )}
    </div>
  );
}
