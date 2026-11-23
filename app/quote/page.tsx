import type { Metadata } from "next";
import QuoteSetup from "@/components/QuoteSetup";

export const metadata: Metadata = {
  title: "New quote · Quotation Studio",
};

export default function QuotePage() {
  return <QuoteSetup />;
}
