"use client";

import { useRef, useState } from "react";
import { greeting, pdfName, waLink } from "@/lib/share";
import { appDefaults } from "@/lib/samples";
import { setServerStatus, useQuote } from "@/lib/store";
import type { Quote, Share } from "@/lib/types";

/** A phone or tablet. Laptops also have a share dialog, but WhatsApp is the better route there. */
const onPhone = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

/** The PDF of this quotation, made by the server. */
async function makePdf(q: Quote): Promise<Blob> {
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
      ((await res.json().catch(() => ({}))) as { message?: string }).message ??
        "The PDF could not be made.",
    );
  return res.blob();
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Share button: the PDF and a greeting go to the client from the phone's share sheet, or from WhatsApp on a laptop. */
export default function SharePanel({ q }: { q: Quote }) {
  const { update } = useQuote();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  // the PDF is made as soon as the panel opens, so the Send tap can open the share sheet at once
  const pdf = useRef<Promise<Blob> | null>(null);
  const staffName = useRef("");

  const start = async () => {
    setOpen(true);
    setNote("");
    let staff = "";
    try {
      const m = (await (await fetch("/api/me")).json()) as {
        user?: { name?: string } | null;
      };
      staff = m.user?.name ?? "";
    } catch {
      /* the greeting works without a name */
    }
    staffName.current = staff;
    setText(greeting(q, staff));
    pdf.current = makePdf(q);
    pdf.current.catch(() => {});
  };

  const record = async (how: Share["how"]) => {
    const who = staffName.current;
    update((cur) => ({
      ...cur,
      shares: [
        ...(cur.shares ?? []),
        { by: who, at: new Date().toISOString(), how },
      ],
    }));
    if (q.cloudId) await setServerStatus(q.cloudId, "issued").catch(() => {});
  };

  const send = async () => {
    setBusy(true);
    setNote("");
    try {
      const phone = onPhone();
      // on a laptop WhatsApp is opened right at the click, before waiting for the PDF, so the browser does not block the new tab
      const link = phone ? null : waLink(q.client.phone, text);
      if (link) window.open(link, "_blank", "noopener");
      const blob = await (pdf.current ?? makePdf(q));
      const name = pdfName(q);
      const file = new File([blob], name, { type: "application/pdf" });
      if (phone && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text, title: name });
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
          throw e;
        }
        await record("phone");
        setNote("Shared.");
        return;
      }
      // laptop: the PDF is saved and the message copied, and the file is attached by hand in WhatsApp
      saveFile(blob, name);
      void navigator.clipboard?.writeText(text).catch(() => {});
      await record(link ? "whatsapp-web" : "download");
      setNote(
        link
          ? "The PDF was saved and WhatsApp opened with your message. Attach the PDF from your downloads."
          : "The PDF was saved and the message copied. Add the client's phone number on the Details step to open WhatsApp directly.",
      );
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not share.");
      pdf.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="btn btn-ghost" onClick={() => void start()}>
        Share
      </button>
      {open && (
        <div className="basis-full rounded-2xl border border-[#e6e0d8] bg-white p-3">
          <label
            className="block text-sm font-medium text-grey"
            htmlFor="share-text"
          >
            Message to the client
          </label>
          <textarea
            id="share-text"
            className="field mt-1 min-h-28"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              className="btn btn-primary"
              disabled={busy || !text}
              onClick={() => void send()}
            >
              {busy ? "Preparing…" : "Send PDF and message"}
            </button>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          {note && (
            <p role="status" className="mt-2 text-sm text-grey">
              {note}
            </p>
          )}
          {(q.shares?.length ?? 0) > 0 && (
            <p className="mt-2 text-xs text-grey">
              Last shared{" "}
              {new Date(q.shares![q.shares!.length - 1].at).toLocaleString()}.
            </p>
          )}
        </div>
      )}
    </>
  );
}
