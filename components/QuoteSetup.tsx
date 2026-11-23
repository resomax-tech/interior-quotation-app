"use client";

import Link from "next/link";
import { TIERS } from "@/lib/catalog";
import { computeTotals, inr, rupeesInWords } from "@/lib/pricing";
import { uid } from "@/lib/samples";
import { useQuote } from "@/lib/store";
import type { ClientInfo, TierId } from "@/lib/types";
import QuoteShell, { Card, Field, Num } from "./QuoteShell";

export default function QuoteSetup() {
  return (
    <QuoteShell>
      <Inner />
    </QuoteShell>
  );
}

function Inner() {
  const { q, update, reset } = useQuote();
  if (!q) return null;
  const t = computeTotals(q);
  const setClient = (k: keyof ClientInfo, v: string) =>
    update({ client: { ...q.client, [k]: v } });
  const phoneBad =
    q.client.phone !== "" && q.client.phone.replace(/\D/g, "").length < 10;
  const emailBad =
    q.client.email !== "" && !/^\S+@\S+\.\S+$/.test(q.client.email);

  return (
    <>
      <Card
        title="Client"
        right={
          <button
            className="btn btn-ghost"
            onClick={() =>
              confirm(
                "Start a new quotation? This one stays saved in your list of clients.",
              ) && reset()
            }
          >
            New quote
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Client name">
            <input
              className="field"
              value={q.client.name}
              onChange={(e) => setClient("name", e.target.value)}
            />
          </Field>
          <Field
            label="Phone"
            hint={phoneBad ? "Enter at least 10 digits" : undefined}
          >
            <input
              className="field"
              inputMode="tel"
              value={q.client.phone}
              onChange={(e) => setClient("phone", e.target.value)}
              aria-invalid={phoneBad}
            />
          </Field>
          <Field
            label="Email"
            hint={emailBad ? "Enter a valid email" : undefined}
          >
            <input
              className="field"
              type="email"
              value={q.client.email}
              onChange={(e) => setClient("email", e.target.value)}
              aria-invalid={emailBad}
            />
          </Field>
          <Field label="Project name">
            <input
              className="field"
              value={q.client.project}
              onChange={(e) => setClient("project", e.target.value)}
            />
          </Field>
          <Field label="Site address">
            <input
              className="field"
              value={q.client.address}
              onChange={(e) => setClient("address", e.target.value)}
            />
          </Field>
          <Field label="Flat type">
            <select
              className="field"
              value={q.client.flat}
              onChange={(e) => setClient("flat", e.target.value)}
            >
              {["2 BHK", "3 BHK", "4 BHK", "Villa", "Other"].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Package">
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((tier) => (
            <button
              key={tier.id}
              onClick={() =>
                update({ tier: tier.id as TierId, price: tier.price })
              }
              aria-pressed={q.tier === tier.id}
              className={`rounded-2xl border-2 p-4 text-left ${q.tier === tier.id ? "border-brand bg-[#eef3fb]" : "border-[#e6e0d8] bg-white"}`}
            >
              <div className="text-lg font-semibold text-navy">{tier.name}</div>
              <div className="text-sm text-grey">{tier.tagline}</div>
              <div className="mt-2 text-xl font-bold text-brand">
                {inr(tier.price)}
              </div>
              <div className="text-xs text-grey">quoted for 3 BHK</div>
            </button>
          ))}
        </div>
        <div className="mt-3 max-w-xs">
          <Field
            label="Package price for this client (₹)"
            hint="Starts at the package price. Edit for 2 or 4 BHK or a special rate."
          >
            <Num
              value={q.price}
              step={1000}
              onChange={(n) => update({ price: n })}
            />
          </Field>
        </div>
      </Card>

      <Card title="Price">
        <div className="space-y-2">
          {q.extras.map((e) => (
            <div key={e.id} className="grid grid-cols-[1fr_130px_44px] gap-2">
              <input
                className="field"
                placeholder="Extra work"
                value={e.label}
                onChange={(ev) =>
                  update({
                    extras: q.extras.map((x) =>
                      x.id === e.id ? { ...x, label: ev.target.value } : x,
                    ),
                  })
                }
              />
              <Num
                value={e.amount}
                step={1000}
                onChange={(n) =>
                  update({
                    extras: q.extras.map((x) =>
                      x.id === e.id ? { ...x, amount: n } : x,
                    ),
                  })
                }
              />
              <button
                className="btn btn-ghost !px-0"
                aria-label="Remove extra"
                onClick={() =>
                  update({ extras: q.extras.filter((x) => x.id !== e.id) })
                }
              >
                ✕
              </button>
            </div>
          ))}
          <button
            className="btn btn-ghost"
            onClick={() =>
              update({
                extras: [...q.extras, { id: uid(), label: "", amount: 0 }],
              })
            }
          >
            + Add extra work
          </button>
        </div>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <Field label="Discount (₹)">
            <Num
              value={q.discount}
              step={1000}
              onChange={(n) => update({ discount: n })}
            />
          </Field>
          <Field label="GST (%)">
            <Num
              value={q.gstPct}
              step={1}
              onChange={(n) => update({ gstPct: n })}
            />
          </Field>
        </div>
        <dl className="mt-4 max-w-md space-y-1 text-sm">
          <Row k="Package" v={inr(t.base)} />
          {t.extras > 0 && <Row k="Extra work" v={inr(t.extras)} />}
          {t.discount > 0 && <Row k="Discount" v={"- " + inr(t.discount)} />}
          <Row k="Amount before GST" v={inr(t.taxable)} />
          <Row k={`GST ${q.gstPct}%`} v={inr(t.gst)} />
          <Row k="Total" v={inr(t.total)} strong />
        </dl>
        <p className="mt-2 text-sm text-grey">{rupeesInWords(t.total)}</p>
      </Card>

      <Card title="Terms">
        <textarea
          className="field !min-h-32 py-2"
          value={q.terms}
          onChange={(e) => update({ terms: e.target.value })}
        />
        <p className="mt-1 text-xs text-grey">
          One term per line. The standard terms are set on the Settings page.
        </p>
      </Card>

      <div className="flex justify-end">
        <Link href="/quote/plan" className="btn btn-primary">
          Next: Plan →
        </Link>
      </div>
    </>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div
      className={`flex justify-between border-b border-[#eee] py-1 ${strong ? "text-base font-bold text-navy" : ""}`}
    >
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
