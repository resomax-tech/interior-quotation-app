import type { Quote } from "./types";

export interface Totals {
  base: number;
  extras: number;
  discount: number;
  taxable: number;
  gst: number;
  total: number;
}

export function computeTotals(q: Pick<Quote, "price" | "extras" | "discount" | "gstPct">): Totals {
  const base = Math.max(0, q.price);
  const extras = q.extras.reduce((s, e) => s + Math.max(0, e.amount), 0);
  const discount = Math.min(Math.max(0, q.discount), base + extras);
  const taxable = base + extras - discount;
  const gst = Math.round((taxable * Math.max(0, q.gstPct)) / 100);
  return { base, extras, discount, taxable, gst, total: taxable + gst };
}

/** Indian digit grouping: 13,67,620 */
export function inr(n: number): string {
  const s = Math.round(n).toString();
  const neg = s.startsWith("-");
  const d = neg ? s.slice(1) : s;
  const last3 = d.slice(-3);
  const rest = d.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  return (neg ? "-" : "") + "₹" + grouped;
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below100(n: number): string {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
}
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? ONES[h] + " Hundred" : "", r ? below100(r) : ""].filter(Boolean).join(" ");
}

export function rupeesInWords(amount: number): string {
  let n = Math.round(amount);
  if (n === 0) return "Zero Rupees Only";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(below1000(crore) + " Crore");
  if (lakh) parts.push(below100(lakh) + " Lakh");
  if (thousand) parts.push(below100(thousand) + " Thousand");
  if (n) parts.push(below1000(n));
  return "Rupees " + parts.join(" ") + " Only";
}
