import type { Metadata } from "next";
import PackagesView from "@/components/PackagesView";

export const metadata: Metadata = { title: "Packages · Interior Quotation App" };

export default function PackagesPage() {
  return <PackagesView />;
}
