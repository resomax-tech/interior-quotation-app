"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ITEMS,
  ROOM_LABEL,
  fmtSize,
  hasVal,
  itemsFor,
  tierById,
} from "@/lib/catalog";
import { legend, planQuote } from "@/lib/placement";
import { planPdfLayout, planWidthMm } from "@/lib/pdfLayout";
import { appDefaults, termGroups } from "@/lib/samples";
import { computeTotals, inr, rupeesInWords } from "@/lib/pricing";
import { pdfName, quoteNo } from "@/lib/share";
import { pendingChanges } from "@/lib/revisions";
import { useQuote } from "@/lib/store";
import type { Quote, RoomType } from "@/lib/types";
import QuoteShell from "./QuoteShell";
import SharePanel from "./SharePanel";
import HistorySwitch from "./HistorySwitch";
import PlanOverview from "./PlanOverview";
import RoomPlan from "./RoomPlan";
import Logo from "./Logo";
import PdfPages from "./PdfPages";
import RoomPhotos from "./RoomPhotos";

export default function QuotationStep() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

export function whatsappText(q: Quote) {
  const t = computeTotals(q);
  const tier = tierById(q.tier);
  return [
    `*${appDefaults.company.signoff}*`,
    `Quotation ${quoteNo(q)}`,
    q.client.name && `Client: ${q.client.name}`,
    q.client.project && `Project: ${q.client.project}`,
    `Package: ${tier.name} (${q.client.flat})`,
    `Rooms: ${q.rooms.map((r) => r.name).join(", ") || "-"}`,
    `Total (incl. GST ${q.gstPct}%): ${inr(t.total)}`,
    `${rupeesInWords(t.total)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Asks the server for the real PDF of this quotation. */
async function fetchPdf(q: Quote): Promise<Blob> {
  const res = await fetch("/api/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      quote: q,
      logo: appDefaults.logoUrl,
      company: appDefaults.company,
    }),
  });
  if (!res.ok)
    throw new Error(
      ((await res.json()) as { message?: string }).message ?? "failed",
    );
  return res.blob();
}

function Inner() {
  const { q } = useQuote();
  const [copied, setCopied] = useState(false);
  const [making, setMaking] = useState(false);
  const [preview, setPreview] = useState<{ url: string; blob: Blob } | null>(
    null,
  );
  if (!q) return null;
  const tier = tierById(q.tier);
  const t = computeTotals(q);
  const results = planQuote(q);
  const layout = planPdfLayout(results, q.tier, {
    hasPlan: !!q.plan,
    hasOverview: results.some((r) => r.room.box),
  });
  const planTypes = new Set<RoomType>(q.rooms.map((r) => r.type));
  const common = ITEMS.filter(
    (i) => i.room === "common" && hasVal(i.tiers[q.tier]),
  );
  const elsewhere = ITEMS.filter(
    (i) =>
      i.room !== "common" &&
      !planTypes.has(i.room) &&
      hasVal(i.tiers[q.tier]) &&
      i.place !== "overlay",
  );
  const terms = termGroups(q.terms);
  const longTerms =
    terms.reduce((n, g) => n + g.items.length + (g.heading ? 1 : 0), 0) > 12;

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <button
          className="btn btn-primary"
          disabled={making}
          onClick={async () => {
            setMaking(true);
            try {
              const url = URL.createObjectURL(await fetchPdf(q));
              const a = document.createElement("a");
              a.href = url;
              a.download = pdfName(q);
              a.click();
              URL.revokeObjectURL(url);
            } catch (e) {
              alert(
                `${e instanceof Error ? e.message : "The PDF could not be made."}`,
              );
            } finally {
              setMaking(false);
            }
          }}
        >
          {making ? "Making PDF…" : "Download PDF"}
        </button>
        <button
          className="btn btn-ghost"
          disabled={making}
          onClick={async () => {
            setMaking(true);
            try {
              const blob = await fetchPdf(q);
              setPreview({ url: URL.createObjectURL(blob), blob });
            } catch (e) {
              alert(
                `${e instanceof Error ? e.message : "The PDF could not be made."}`,
              );
            } finally {
              setMaking(false);
            }
          }}
        >
          {making ? "Making PDF…" : "Preview pages"}
        </button>
        <SharePanel q={q} />
        <button
          className="btn btn-ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(whatsappText(q));
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              alert(whatsappText(q));
            }
          }}
        >
          {copied ? "Copied ✓" : "Copy WhatsApp summary"}
        </button>
        <Link href="/quote/checks" className="btn btn-ghost">
          Internal sheet
        </Link>
        {/* only worth asking once something has been issued */}
        {(q.revisions?.length ?? 0) > 0 && (
          <div className="basis-full">
            <HistorySwitch />
          </div>
        )}
      </div>

      {preview && (
        <div className="no-print fixed inset-0 z-50 flex flex-col bg-[#262626]">
          <div className="flex items-center justify-between gap-2 bg-[#1a1a1a] px-4 py-2 text-sm text-white">
            <span>Page preview: exactly as the PDF will print</span>
            <span className="flex gap-2">
              <a
                className="btn btn-primary !min-h-9"
                href={preview.url}
                download={pdfName(q)}
              >
                Download PDF
              </a>
              <button
                className="btn btn-ghost !min-h-9"
                onClick={() => {
                  URL.revokeObjectURL(preview.url);
                  setPreview(null);
                }}
              >
                Close
              </button>
            </span>
          </div>
          <PdfPages blob={preview.blob} />
        </div>
      )}

      <article className="sheet" id="quotation">
        <header className="mb-5 flex items-start justify-between gap-4">
          <div className="rounded-2xl bg-brand px-5 py-3 text-white">
            <div className="text-xs font-medium tracking-widest opacity-80">
              QUOTATION
            </div>
            <div className="text-xl font-bold">{tier.name} Package</div>
          </div>
          {appDefaults.logoUrl === "none" ? (
            <div className="text-right text-lg font-bold text-brand">
              {appDefaults.company.brand}
            </div>
          ) : (
            <Logo className="h-12 w-auto shrink-0" />
          )}
        </header>

        <section className="avoid-break mb-3 grid grid-cols-2 gap-x-6 gap-y-1.5 border-b border-[#e6e0d8] pb-3 text-[13px]">
          <Meta k="Quotation no." v={quoteNo(q)} />
          <Meta k="Date" v={niceDate(q.date)} />
          <Meta k="Client" v={q.client.name || "-"} />
          <Meta k="Phone" v={q.client.phone || "-"} />
          <Meta k="Project" v={q.client.project || "-"} />
          <Meta k="Flat type" v={q.client.flat} />
          <Meta k="Site address" v={q.client.address || "-"} wide />
        </section>

        <p className="avoid-break mb-5 rounded-lg bg-[#f1f5fb] px-4 py-2 text-[13px] text-ink">
          <b className="text-brand">{tier.name} package</b> ({q.client.flat}):{" "}
          <b>{inr(t.total)}</b> including GST {q.gstPct}%
        </p>

        {q.showHistory && (q.revisions?.length ?? 0) > 0 && (
          <section className="avoid-break mb-5 text-[11px]">
            <h2 className="mb-1 text-sm uppercase">Revision history</h2>
            <table className="q-table">
              <tbody>
                {q.revisions!.map((r) => (
                  <tr key={r.rev}>
                    <td style={{ width: 60 }}>Rev {r.rev}</td>
                    <td className="whitespace-nowrap" style={{ width: 90 }}>
                      {niceDate(r.date)}
                    </td>
                    <td>{r.note || "Issued"}</td>
                  </tr>
                ))}
                <tr>
                  <td>Rev {q.rev}</td>
                  <td className="whitespace-nowrap">{niceDate(q.date)}</td>
                  <td>
                    {(pendingChanges(q) ?? []).slice(0, 6).join("; ") ||
                      "This revision"}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {q.plan && (
          <section className="mb-6">
            <h2 className="mb-2 text-base uppercase [break-after:avoid]">
              Floor plan{results.some((r) => r.room.box) ? " with units" : ""}
            </h2>
            {results.some((r) => r.room.box) ? (
              <PlanOverview
                plan={q.plan}
                results={results}
                maxHeightMm={layout.planMm}
                listOnNewPage={layout.listOnNewPage}
              />
            ) : (
              <div className="rounded-lg border border-[#e6e0d8] bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={q.plan}
                  alt="Floor plan"
                  className="mx-auto max-h-[420px] w-auto max-w-full"
                />
              </div>
            )}
          </section>
        )}

        {results.map((r, i) => {
          const leg = legend(r);
          const firstOfType =
            results.findIndex((x) => x.room.type === r.room.type) === i;
          return (
            <div
              key={r.room.id}
              data-fit="room"
              className="avoid-break mb-8 print:mb-[8mm]"
              style={{
                ...(layout.rooms[i]?.breakBefore
                  ? { breakBefore: "page" }
                  : {}),
                ...(layout.rooms[i]?.gapMm && !layout.rooms[i]?.picMm
                  ? { marginBottom: `${4 + layout.rooms[i].gapMm}mm` }
                  : {}),
              }}
            >
              <section>
                <h2 className="mb-3 text-base uppercase">
                  {i + 1}. {r.room.name}
                  <span className="ml-2 text-xs font-medium text-grey normal-case">
                    {sameKind(r.room.name, ROOM_LABEL[r.room.type])
                      ? ""
                      : `${ROOM_LABEL[r.room.type]} · `}
                    {r.room.w}&apos; x {r.room.l}
                    &apos;
                  </span>
                </h2>
                <div
                  data-fit="grid"
                  data-pw-base={planWidthMm(r.room.w, r.room.l)}
                  className="grid gap-4 sm:grid-cols-[1fr_1fr] print:grid-cols-[var(--pw)_1fr]"
                  style={
                    {
                      "--pw": `${layout.rooms[i]?.planMm || planWidthMm(r.room.w, r.room.l)}mm`,
                    } as React.CSSProperties
                  }
                >
                  <div className="self-start rounded-lg border border-[#e6e0d8]">
                    <RoomPlan
                      room={r.room}
                      units={r.units}
                      showZone={false}
                      margin={0.9}
                    />
                  </div>
                  <table className="q-table self-start">
                    <thead>
                      <tr>
                        <th style={{ width: 28 }}>#</th>
                        <th>Item</th>
                        <th>Size</th>
                        <th style={{ width: 24 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {leg.map((l) => (
                        <tr key={l.n}>
                          <td>{l.n}</td>
                          <td>
                            <ItemName name={l.name} />
                          </td>
                          <td className="whitespace-nowrap">{l.size}</td>
                          <td className="font-bold text-ok">✓</td>
                        </tr>
                      ))}
                      {r.listed.length + r.unplaced.length > 0 && (
                        <tr className="avoid-break">
                          <td
                            colSpan={4}
                            className="!bg-transparent pt-2 text-[10px] font-bold uppercase tracking-wide text-brand"
                          >
                            Also included
                          </td>
                        </tr>
                      )}
                      {r.listed.map((l, k) => (
                        <tr key={"l" + k}>
                          <td>·</td>
                          <td>
                            <ItemName name={l.name} />
                          </td>
                          <td className="whitespace-nowrap">
                            {l.size === "Included" ? "" : l.size}
                          </td>
                          <td className="font-bold text-ok">✓</td>
                        </tr>
                      ))}
                      {r.unplaced.map((u, k) => (
                        <tr key={"u" + k}>
                          <td>·</td>
                          <td>
                            {u.name}
                            <div className="text-[10px] text-grey">
                              Included in package, layout to be confirmed on
                              site
                            </div>
                          </td>
                          <td className="whitespace-nowrap">{u.size}</td>
                          <td className="font-bold text-ok">✓</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {firstOfType && (
                <RoomPhotos
                  type={r.room.type}
                  tier={q.tier}
                  picMm={layout.rooms[i]?.picMm}
                  extraMm={layout.rooms[i]?.extraMm}
                  topGapMm={layout.rooms[i]?.gapMm}
                />
              )}
            </div>
          );
        })}

        {common.length > 0 && (
          <div data-fit="room" className="avoid-break mb-6">
            <section data-fit="follow" className="mx-auto">
              <h2 className="mb-2 text-base uppercase">
                {results.length + 1}. Common works
              </h2>
              <table className="q-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Size / quantity</th>
                    <th style={{ width: 24 }} />
                  </tr>
                </thead>
                <tbody>
                  {common.map((i) => (
                    <tr key={i.id}>
                      <td>{i.name}</td>
                      <td>
                        {i.tiers[q.tier] === true
                          ? "Included"
                          : fmtSize(i.tiers[q.tier])}
                      </td>
                      <td className="font-bold text-ok">✓</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <RoomPhotos type="common" tier={q.tier} picMm={120} />
          </div>
        )}

        {elsewhere.length > 0 && (
          <section className="avoid-break mx-auto mb-6 max-w-[150mm]">
            <h2 className="mb-1 text-base uppercase">
              {results.length + (common.length > 0 ? 2 : 1)}. Also included in
              your package
            </h2>
            <p className="mb-2 text-[11px] text-grey">
              These rooms are not marked on the plan, so the exact location of
              these items will be confirmed on site.
            </p>
            <table className="q-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Size</th>
                  <th style={{ width: 24 }} />
                </tr>
              </thead>
              <tbody>
                {Array.from(new Set(elsewhere.map((i) => i.room))).map((rt) => [
                  <tr key={"h" + rt}>
                    <td
                      colSpan={3}
                      className="!bg-transparent pt-2 text-[10px] font-bold uppercase tracking-wide text-brand"
                    >
                      {ROOM_LABEL[rt as RoomType]}
                    </td>
                  </tr>,
                  ...elsewhere
                    .filter((i) => i.room === rt)
                    .map((i) => (
                      <tr key={i.id}>
                        <td>{i.name}</td>
                        <td>
                          {i.tiers[q.tier] === true
                            ? "Included"
                            : fmtSize(i.tiers[q.tier])}
                        </td>
                        <td className="font-bold text-ok">✓</td>
                      </tr>
                    )),
                ])}
              </tbody>
            </table>
          </section>
        )}

        <section className="avoid-break mx-auto mb-6 max-w-[150mm]">
          <h2 className="mb-2 text-base uppercase">Price summary</h2>
          <table className="q-table">
            <tbody>
              <tr>
                <td>
                  {tier.name} package ({q.client.flat})
                </td>
                <td className="text-right">{inr(t.base)}</td>
              </tr>
              {q.extras
                .filter((e) => e.amount > 0)
                .map((e) => (
                  <tr key={e.id}>
                    <td>{e.label || "Extra work"}</td>
                    <td className="text-right">{inr(e.amount)}</td>
                  </tr>
                ))}
              {t.discount > 0 && (
                <tr>
                  <td>Discount</td>
                  <td className="text-right">- {inr(t.discount)}</td>
                </tr>
              )}
              <tr>
                <td>Amount before GST</td>
                <td className="text-right">{inr(t.taxable)}</td>
              </tr>
              <tr>
                <td>GST {q.gstPct}%</td>
                <td className="text-right">{inr(t.gst)}</td>
              </tr>
              <tr
                style={{
                  background: "#194994",
                  color: "#fff",
                  fontWeight: 700,
                }}
              >
                <td>Total</td>
                <td className="text-right">{inr(t.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-[12px] font-medium">
            {rupeesInWords(t.total)}
          </p>
        </section>

        {/* terms, signature and address stay together; long terms (many lines) print in two columns so they do not fill a page alone */}
        <div className="avoid-break">
          <section
            className={`mx-auto mb-8 text-[11px] text-grey ${longTerms ? "" : "max-w-[150mm]"}`}
          >
            <h2 className="mb-1 text-base uppercase">Terms</h2>
            <div className={longTerms ? "print:columns-2 print:gap-x-8" : ""}>
              {terms.map((g, gi) => (
                <div
                  key={gi}
                  className={`${gi > 0 ? "mt-2" : ""} [break-inside:avoid]`}
                >
                  {g.heading && (
                    <h3 className="mb-0.5 text-[12px] font-semibold text-ink">
                      {g.heading}
                    </h3>
                  )}
                  <ul className="list-disc pl-5">
                    {g.items.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <footer className="avoid-break grid grid-cols-2 gap-10 pt-14 text-[12px]">
            <div className="border-t border-ink pt-1">Client signature</div>
            <div className="border-t border-ink pt-1 text-right">
              For {appDefaults.company.signoff}
            </div>
          </footer>
          <p className="avoid-break mt-10 border-t border-dashed border-[#c9c2b8] pt-2 text-[10.5px] text-grey">
            <strong className="text-ink">{appDefaults.company.name}</strong>
            <br />
            {appDefaults.company.address}
            <br />
            {appDefaults.company.phones} | {appDefaults.company.email} |{" "}
            {appDefaults.company.web}
          </p>
        </div>
      </article>

      {itemsFor("common", q.tier).length === 0 && null}
    </>
  );
}

function Meta({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <span className="font-semibold text-brand">{k}: </span>
      {v}
    </div>
  );
}

/** 2026-11-20 shown as 20-11-2026. */
function niceDate(d: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : d;
}

/** An item name with a bracketed note under it in small grey text, so long names do not break into several lines. */
function ItemName({ name }: { name: string }) {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(name);
  if (!m) return <>{name}</>;
  return (
    <>
      {m[1]}
      <div className="text-[9px] leading-tight text-grey">({m[2]})</div>
    </>
  );
}

/** True when the room's name already says what kind of room it is, so the kind need not be repeated. */
function sameKind(name: string, label: string) {
  const first = label.toLowerCase().split(/[\s/]+/)[0];
  return !!first && name.toLowerCase().includes(first);
}
