"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tierById } from "@/lib/catalog";
import { computeTotals, inr } from "@/lib/pricing";
import type { QuoteRow, QuoteStatus } from "@/lib/quotes";
import {
  copyServer,
  deleteServer,
  importLegacy,
  listServer,
  openServer,
  setServerStatus,
  useQuote,
  useSync,
} from "@/lib/store";
import type { Quote } from "@/lib/types";
import Logo from "./Logo";
import UserBadge from "./UserBadge";

const blank = (q: Quote) =>
  q.rooms.length === 0 &&
  q.client.name.trim() === "" &&
  q.client.project.trim() === "";

const STATUS: { id: QuoteStatus; label: string }[] = [
  { id: "draft", label: "Draft" },
  { id: "issued", label: "Issued" },
  { id: "accepted", label: "Accepted" },
  { id: "lost", label: "Lost" },
];

/** One line of the clients table. */
interface Line {
  key: string;
  /** the id on the server; absent for a new quote that has not reached it yet */
  id?: string;
  ref: string;
  name: string;
  project: string;
  phone: string;
  email: string;
  tier: string;
  rooms: number;
  total: number;
  rev: string;
  date: string;
  status?: QuoteStatus;
  owner?: string;
  open: boolean;
}

const fromQuote = (r: Quote, open: boolean): Line => ({
  key: r.ref,
  id: r.cloudId,
  ref: r.ref,
  name: r.client.name,
  project: r.client.project || r.client.flat,
  phone: r.client.phone,
  email: r.client.email,
  tier: r.tier,
  rooms: r.rooms.length,
  total: computeTotals(r).total,
  rev: r.rev,
  date: r.date,
  open,
});

export default function StartScreen() {
  const router = useRouter();
  const { q, reset } = useQuote();
  const sync = useSync();
  const [find, setFind] = useState("");
  const [remote, setRemote] = useState<QuoteRow[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [moved, setMoved] = useState(0);

  const server = sync.mode === "server";

  const refresh = useCallback(async () => {
    try {
      const d = await listServer();
      setRemote(d.quotes);
      setAdmin(d.admin);
      setProblem("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Could not load the list.");
    }
  }, []);

  // quotations that older versions kept in this browser move to the server once, then are cleared from the browser
  const moving = useRef(false);
  useEffect(() => {
    if (!server || moving.current) return;
    moving.current = true;
    importLegacy()
      .then((r) => {
        if (r.done) {
          setMoved(r.done);
          return refresh();
        }
        if (r.failed)
          setProblem(
            `${r.failed} quotation${r.failed === 1 ? "" : "s"} from this device could not be moved to the server. Reload to try again.`,
          );
      })
      .catch(() => {});
  }, [server, refresh]);

  // load the list when the server is known to be in use, and again after each save lands
  useEffect(() => {
    if (!server || sync.state === "saving") return;
    let live = true;
    listServer()
      .then((d) => {
        if (!live) return;
        setRemote(d.quotes);
        setAdmin(d.admin);
        setProblem("");
      })
      .catch((e) => {
        if (live)
          setProblem(
            e instanceof Error ? e.message : "Could not load the list.",
          );
      });
    return () => {
      live = false;
    };
  }, [server, sync.state]);

  const lines: Line[] = useMemo(() => {
    if (!server) return q && !blank(q) ? [fromQuote(q, true)] : [];
    const rows: Line[] = (remote ?? []).map((r) => ({
      key: r.id,
      id: r.id,
      ref: r.ref,
      name: r.clientName,
      project: r.project,
      phone: r.phone,
      email: "",
      tier: r.tier,
      rooms: r.rooms,
      total: r.total,
      rev: r.rev,
      date: r.date,
      status: r.status,
      owner: r.ownerName,
      open: q?.cloudId === r.id,
    }));
    // a new quotation that has not reached the server yet
    return q && !blank(q) && !q.cloudId
      ? [{ ...fromQuote(q, true), status: "draft" as const }, ...rows]
      : rows;
  }, [server, q, remote]);

  const needle = find.trim().toLowerCase();
  const shown = needle
    ? lines.filter((r) =>
        [r.name, r.project, r.phone, r.email, r.ref, r.owner ?? ""].some((v) =>
          v.toLowerCase().includes(needle),
        ),
      )
    : lines;

  const wrap = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await f();
      setProblem("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That did not work.");
    }
    setBusy(false);
  };

  const open = async (r: Line) => {
    if (r.open) return router.push("/quote");
    if (server && r.id) {
      if (await openServer(r.id)) router.push("/quote");
      else setProblem("Could not open that quotation.");
    }
  };

  const copy = (r: Line) =>
    wrap(async () => {
      await copyServer(r.id!);
      await refresh();
    });

  const remove = (r: Line) => {
    if (
      !confirm(
        `Delete the quotation for ${r.name || r.ref}? This cannot be undone.`,
      )
    )
      return;
    void wrap(async () => {
      await deleteServer(r.id!);
      await refresh();
    });
  };

  const status = (r: Line, s: QuoteStatus) =>
    r.id &&
    wrap(async () => {
      await setServerStatus(r.id!, s);
      setRemote(
        (l) => l && l.map((x) => (x.id === r.id ? { ...x, status: s } : x)),
      );
    });

  const cols = server ? (admin ? 9 : 8) : 7;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <Logo className="h-10 w-auto" />
        <UserBadge />
      </div>
      <h1 className="text-3xl font-semibold leading-tight text-navy sm:text-4xl">
        Interior Quotation App
      </h1>
      <p className="mt-3 text-lg text-grey">
        Choose a package, place its units in every room, and send a quotation in
        minutes.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          className="btn btn-primary"
          onClick={() => {
            reset();
            router.push("/quote");
          }}
        >
          New quotation
        </button>
        <Link href="/packages" className="btn btn-ghost">
          View packages
        </Link>
      </div>

      {moved > 0 && (
        <p className="mt-6 rounded-xl border border-[#e6e0d8] bg-[#faf8f5] p-3 text-sm">
          {moved} quotation{moved === 1 ? "" : "s"} that{" "}
          {moved === 1 ? "was" : "were"} kept on this device{" "}
          {moved === 1 ? "has" : "have"} been moved to the server.
        </p>
      )}
      {sync.mode === "browser" && (
        <p role="alert" className="mt-6 text-sm font-medium text-red-700">
          {sync.message}
        </p>
      )}

      <section className="mt-8" aria-labelledby="clients-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="clients-h" className="text-xl font-semibold text-navy">
            Clients{" "}
            <span className="text-base font-normal text-grey">
              ({lines.length})
            </span>
          </h2>
          <input
            className="field !w-full sm:!w-72"
            type="search"
            placeholder="Search name, project, phone or number"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            aria-label="Search clients"
          />
        </div>
        {problem && (
          <p role="alert" className="mb-3 text-sm text-red-700">
            {problem}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#e6e0d8] bg-white">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="border-b border-[#e6e0d8] bg-[#faf8f5] text-xs uppercase tracking-wide text-grey">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Client</th>
                <th className="hidden px-3 py-2.5 font-semibold md:table-cell">
                  Phone
                </th>
                <th className="px-3 py-2.5 font-semibold">Package</th>
                <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                  Rooms
                </th>
                <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                {server && (
                  <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                    Status
                  </th>
                )}
                {server && admin && (
                  <th className="hidden px-3 py-2.5 font-semibold md:table-cell">
                    Created by
                  </th>
                )}
                <th className="hidden px-3 py-2.5 font-semibold md:table-cell">
                  Date
                </th>
                <th className="px-3 py-2.5 text-right font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr
                  key={r.key}
                  className="border-b border-[#f0ebe4] last:border-0 hover:bg-[#faf8f5]"
                >
                  <td className="px-3 py-3">
                    <button className="text-left" onClick={() => open(r)}>
                      <span className="block font-semibold text-navy">
                        {r.name || "Unnamed client"}
                      </span>
                      <span className="block text-xs text-grey">
                        {r.project}
                        {r.project ? " · " : ""}
                        {r.ref}
                        {r.rev !== "A" ? ` · Rev ${r.rev}` : ""}
                        {r.open ? " · open now" : ""}
                      </span>
                    </button>
                  </td>
                  <td className="hidden px-3 py-3 md:table-cell">
                    {r.phone || "-"}
                  </td>
                  <td className="px-3 py-3">
                    {tierById(r.tier as Quote["tier"]).name}
                  </td>
                  <td className="hidden px-3 py-3 sm:table-cell">{r.rooms}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-medium">
                    {inr(r.total)}
                  </td>
                  {server && (
                    <td className="hidden px-3 py-3 sm:table-cell">
                      {r.id ? (
                        <select
                          className="field !min-h-9 !w-auto !py-1 text-sm"
                          aria-label={`Status of ${r.name || r.ref}`}
                          value={r.status}
                          disabled={busy}
                          onChange={(e) =>
                            status(r, e.target.value as QuoteStatus)
                          }
                        >
                          {STATUS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-grey">Saving…</span>
                      )}
                    </td>
                  )}
                  {server && admin && (
                    <td className="hidden px-3 py-3 md:table-cell">
                      {r.owner ?? "-"}
                    </td>
                  )}
                  <td className="hidden whitespace-nowrap px-3 py-3 md:table-cell">
                    {r.date}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <button
                      className="btn btn-ghost !min-h-9 !px-3 text-sm"
                      onClick={() => open(r)}
                    >
                      Open
                    </button>{" "}
                    {r.id && (
                      <>
                        <button
                          className="btn btn-ghost !min-h-9 !px-3 text-sm"
                          disabled={busy}
                          onClick={() => copy(r)}
                        >
                          Copy
                        </button>{" "}
                        <button
                          className="btn btn-ghost !min-h-9 !px-3 text-sm"
                          disabled={busy}
                          aria-label={`Delete ${r.name || r.ref}`}
                          onClick={() => remove(r)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td
                    colSpan={cols}
                    className="px-3 py-8 text-center text-grey"
                  >
                    {server && remote === null
                      ? "Loading…"
                      : lines.length === 0
                        ? "No clients yet. Press New quotation to make the first one."
                        : "No client matches that search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-6 text-sm text-grey">
        Works on laptop, tablet and phone.{" "}
        {server
          ? "Quotes are saved on the server."
          : "Quotes cannot be saved until a database is connected."}
      </p>
    </main>
  );
}
