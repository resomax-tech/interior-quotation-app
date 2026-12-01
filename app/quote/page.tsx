import type { Metadata } from "next";
import QuoteSetup from "@/components/QuoteSetup";

export const metadata: Metadata = {
  title: "New quote · Interior Quotation App",
};

export default function QuotePage() {
  return <QuoteSetup />;
}
