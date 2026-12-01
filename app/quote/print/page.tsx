import type { Metadata } from "next";
import QuotationStep from "@/components/QuotationStep";

export const metadata: Metadata = { title: "Quotation · Interior Quotation App" };

export default function PrintPage() {
  return <QuotationStep />;
}
