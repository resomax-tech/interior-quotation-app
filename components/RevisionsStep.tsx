"use client";

import { useState } from "react";
import { inr } from "@/lib/pricing";
import { computeTotals } from "@/lib/pricing";
import {
  changesBetween,
  issueRevision,
  pendingChanges,
  restoreRevision,
} from "@/lib/revisions";
import { useQuote } from "@/lib/store";
import QuoteShell, { Card, Field } from "./QuoteShell";
import HistorySwitch from "./HistorySwitch";

export default function RevisionsStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

function Inner() {
  const { q, update } = useQuote();
  const [note, setNote] = useState("");
  if (!q) return null;
  const revs = q.revisions ?? [];
  const pending = pendingChanges(q);

  return (
    <>
      <Card title={`Working copy: Rev ${q.rev}`}>
        <p className="mb-3 text-sm text-grey">
          When you send a quotation, issue it here. That saves exactly what was
          sent as Rev {q.rev} and you carry on editing as the next revision,
          with a change log written for you.
        </p>
        {pending && (
          <div className="mb-3 rounded-lg bg-zebra2 p-3 text-sm">
            <b>Changes since Rev {revs[revs.length - 1].rev}</b>
            {pending.length === 0 ? (
              <p className="text-grey">No changes yet.</p>
            ) : (
              <ul className="mt-1 list-disc pl-5">
                {pending.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="max-w-lg">
          <Field label="Note for this revision (optional)">
            <input
              className="field"
              value={note}
              placeholder="e.g. Kitchen finish changed"
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <div className="mt-2">
            <HistorySwitch />
          </div>
          <p className="text-xs text-grey">
            {q.showHistory
              ? "The client sees the revision letter, the notes and the list of changes. Do not write anything private."
              : "Only your team sees the revision letter, the notes and the list of changes."}
          </p>
        </div>
        <button
          className="btn btn-primary mt-3"
          onClick={() => {
            if (
              !confirm(
                `Issue Rev ${q.rev}? It will be saved as sent (${inr(computeTotals(q).total)}) and you will continue as the next revision.`,
              )
            )
              return;
            update((cur) => issueRevision(cur, note));
            setNote("");
          }}
        >
          Issue Rev {q.rev}
        </button>
      </Card>

      <Card title="Issued revisions">
        {revs.length === 0 && (
          <p className="text-sm text-grey">Nothing issued yet.</p>
        )}
        <ol className="space-y-4">
          {[...revs].reverse().map((r, k, arr) => {
            const prev = arr[k + 1];
            const log = prev ? changesBetween(prev.snapshot, r.snapshot) : null;
            return (
              <li
                key={r.rev}
                className="rounded-xl border border-[#e6e0d8] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-navy">Rev {r.rev}</span>{" "}
                    <span className="text-sm text-grey">{r.date}</span>
                    <div className="text-sm">
                      {inr(computeTotals(r.snapshot).total)}
                    </div>
                  </div>
                  <button
                    className="btn btn-ghost !min-h-9 text-sm"
                    onClick={() =>
                      confirm(
                        `Replace the working copy with Rev ${r.rev}? Unissued changes will be lost.`,
                      ) && update((cur) => restoreRevision(cur, r.rev))
                    }
                  >
                    Use as working copy
                  </button>
                </div>
                {r.note && <p className="mt-1 text-sm">{r.note}</p>}
                <div className="mt-2 text-sm">
                  {log === null ? (
                    <span className="text-grey">First issue.</span>
                  ) : log.length === 0 ? (
                    <span className="text-grey">
                      No changes from Rev {prev.rev}.
                    </span>
                  ) : (
                    <ul className="list-disc pl-5">
                      {log.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
