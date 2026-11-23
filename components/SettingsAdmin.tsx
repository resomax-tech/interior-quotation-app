"use client";

import { useEffect, useRef, useState } from "react";
import { logoSrc } from "@/lib/company";
import type { Settings } from "@/lib/settings";

const IDS = ["gold", "diamond", "platinum"] as const;

/** Shrinks a chosen picture to at most 600 px wide and returns it as a data URL (png stays png, so a clear background is kept). */
function pictureToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, 600 / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const png = file.type === "image/png" || file.type === "image/webp";
      const out = png
        ? c.toDataURL("image/png")
        : c.toDataURL("image/jpeg", 0.9);
      if (out.length > 380_000)
        reject(new Error("That picture is too large. Use a smaller one."));
      else resolve(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          "That file could not be read as a picture. Use a png, jpg or webp.",
        ),
      );
    };
    img.src = url;
  });
}

/** Admin form: package prices, GST and the terms that new quotations start with. */
export default function SettingsAdmin() {
  const [s, setS] = useState<Settings | null>(null);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState("");
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then(setS)
      .catch(() => setMsg("Could not load the settings."));
  }, []);

  if (!s) return <p className="text-grey">{msg || "Loading…"}</p>;

  const setTier = (
    id: (typeof IDS)[number],
    patch: Partial<Settings["tiers"]["gold"]>,
  ) =>
    setS({ ...s, tiers: { ...s.tiers, [id]: { ...s.tiers[id], ...patch } } });

  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      const r = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s),
      });
      const d = (await r.json().catch(() => ({}))) as { message?: string };
      setMsg(
        r.ok
          ? "Saved. New quotations will start with these."
          : (d.message ?? "That did not work."),
      );
    } finally {
      setSaving(false);
    }
  };

  const useLink = () => {
    const v = link.trim();
    if (!/^https:\/\/\S+$/.test(v)) {
      setMsg("The logo link must start with https://");
      return;
    }
    setMsg("");
    setS({ ...s, logoUrl: v });
    setLink("");
  };

  const setCo = (patch: Partial<Settings["company"]>) =>
    setS({ ...s, company: { ...s.company, ...patch } });

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-semibold text-navy">Company</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              [
                "name",
                "Company name (printed at the foot of the quotation)",
                120,
              ],
              ["brand", "Short name (WhatsApp message and PDF file name)", 60],
              [
                "signoff",
                "Signature line: For ...  (also the heading of the WhatsApp summary)",
                120,
              ],
              ["phones", "Phone numbers", 120],
              ["email", "Email", 120],
              ["web", "Website", 120],
            ] as const
          ).map(([k, label, max]) => (
            <div key={k}>
              <label className="block text-sm text-grey" htmlFor={`co-${k}`}>
                {label}
              </label>
              <input
                id={`co-${k}`}
                className="field"
                maxLength={max}
                value={s.company[k]}
                onChange={(e) => setCo({ [k]: e.target.value })}
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label className="block text-sm text-grey" htmlFor="co-address">
              Address
            </label>
            <textarea
              id="co-address"
              className="field min-h-20"
              maxLength={300}
              value={s.company.address}
              onChange={(e) => setCo({ address: e.target.value })}
            />
          </div>
        </div>
        <p className="mt-2 text-sm text-grey">
          These appear on every new and existing quotation and its PDF. The logo
          is set below.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-semibold text-navy">Logo</h2>
        <div className="mb-3 flex min-h-20 items-center rounded-xl border border-[#e6e0d8] bg-[#faf8f5] p-4">
          {s.logoUrl === "none" ? (
            <span className="text-sm text-grey">
              No logo (nothing is shown)
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc(s.logoUrl)}
              alt="Current logo"
              className="h-14 w-auto max-w-full"
              onError={() =>
                setMsg("That logo could not be loaded. Check the link.")
              }
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={pick}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                setMsg("");
                setS({ ...s, logoUrl: await pictureToDataUrl(f) });
              } catch (x) {
                setMsg((x as Error).message);
              }
            }}
          />
          <button
            className="btn btn-ghost"
            onClick={() => pick.current?.click()}
          >
            Upload a logo
          </button>
          {s.logoUrl !== "none" && (
            <button
              className="btn btn-ghost"
              onClick={() => setS({ ...s, logoUrl: "none" })}
            >
              Remove the logo
            </button>
          )}
          {s.logoUrl !== "default" && (
            <button
              className="btn btn-ghost"
              onClick={() => setS({ ...s, logoUrl: "default" })}
            >
              Use the default logo
            </button>
          )}
          {s.logoUrl !== "" && (
            <button
              className="btn btn-ghost"
              onClick={() => setS({ ...s, logoUrl: "" })}
            >
              Use the standard logo
            </button>
          )}
        </div>
        <label className="mt-3 block text-sm text-grey" htmlFor="logo-link">
          Or paste a web link to the logo (https://…)
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="logo-link"
            className="field !w-full sm:!w-96"
            inputMode="url"
            placeholder="https://example.com/logo.png"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <button className="btn btn-ghost" onClick={useLink}>
            Use this link
          </button>
        </div>
        <p className="mt-2 text-sm text-grey">
          It shows in the header and on the quotation and its PDF. A picture
          with a clear background (png) looks best. A web link must stay online,
          or the logo will disappear from new PDFs. Press Save below to keep the
          change.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-semibold text-navy">Package prices</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {IDS.map((id) => (
            <div key={id}>
              <div className="mb-1 font-medium capitalize text-navy">{id}</div>
              <label className="block text-sm text-grey" htmlFor={`p-${id}`}>
                Price (₹, before GST)
              </label>
              <input
                id={`p-${id}`}
                className="field"
                type="number"
                min={0}
                inputMode="numeric"
                value={s.tiers[id].price}
                onChange={(e) =>
                  setTier(id, {
                    price: Math.round(Number(e.target.value)) || 0,
                  })
                }
              />
              <label
                className="mt-2 block text-sm text-grey"
                htmlFor={`t-${id}`}
              >
                Tagline
              </label>
              <input
                id={`t-${id}`}
                className="field"
                maxLength={80}
                value={s.tiers[id].tagline}
                onChange={(e) => setTier(id, { tagline: e.target.value })}
              />
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-grey">
          Quotations already made keep the price they were made with.
        </p>
      </section>

      <section className="rounded-2xl border border-[#e6e0d8] bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-semibold text-navy">GST and terms</h2>
        <label className="block text-sm text-grey" htmlFor="gst">
          GST (%)
        </label>
        <input
          id="gst"
          className="field !w-32"
          type="number"
          min={0}
          max={100}
          step={0.5}
          value={s.gstPct}
          onChange={(e) => setS({ ...s, gstPct: Number(e.target.value) || 0 })}
        />
        <label className="mt-3 block text-sm text-grey" htmlFor="terms">
          Terms and conditions: one line for each point. A line that starts with
          ## is a heading for the lines under it (for example ## Payment Terms)
        </label>
        <textarea
          id="terms"
          className="field min-h-40"
          value={s.terms}
          onChange={(e) => setS({ ...s, terms: e.target.value })}
        />
      </section>

      <div className="flex items-center gap-3">
        <button
          className="btn btn-primary"
          disabled={saving}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {msg && (
          <p role="status" className="text-sm text-grey">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
