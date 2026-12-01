import { tierById } from "./catalog";
import { computeTotals, inr } from "./pricing";
import { appDefaults } from "./samples";
import type { Quote } from "./types";

/** The message that goes with the PDF. Staff can edit it before sending. */
export function greeting(q: Quote, staff: string): string {
  const total = inr(computeTotals(q).total);
  const name = q.client.name.trim();
  return [
    `Hello${name ? ` ${name}` : ""}, thank you for your time.`,
    `Please find your ${tierById(q.tier).name} package quotation (${q.ref}) attached. Total ${total} incl. GST ${q.gstPct}%.`,
    "Happy to help with any changes.",
    `- ${staff ? `${staff}, ` : ""}${appDefaults.company.brand}`,
  ].join("\n");
}

/** A WhatsApp chat link for a phone number as people write it. Ten digits are taken as Indian numbers. Null if it is not usable. */
export function waLink(phone: string, text: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "91" + d;
  if (d.length < 11 || d.length > 15) return null;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

/** The quotation number as the client sees it. The revision letter is added only when revisions are shown to them. */
export function quoteNo(
  q: Pick<Quote, "ref" | "rev" | "showHistory">,
): string {
  return q.showHistory && q.rev ? `${q.ref} (Rev ${q.rev})` : q.ref;
}

/**
 * File name for the PDF: company, client, date and quotation number, e.g. Itivas-Interiors_Mr-Rao_2026-11-18_ITV-261118-K7M4.pdf,
 * ending in -RevB when revisions are shown to the client.
 */
export function pdfName(q: Quote): string {
  const part = (s: string, fallback: string) =>
    s
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40) || fallback;
  return (
    [
      part(appDefaults.company.brand, "Quotation"),
      part(q.client.name, "Client"),
      q.date,
      part(q.ref, "Quotation") +
        (q.showHistory ? `-Rev${part(q.rev, "A")}` : ""),
    ].join("_") + ".pdf"
  );
}
