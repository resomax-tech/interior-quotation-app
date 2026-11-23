import type { Metadata } from "next";
import PackagesView from "@/components/PackagesView";

export const metadata: Metadata = { title: "Packages · Quotation Studio" };

export default function PackagesPage() {
  return <PackagesView />;
}
