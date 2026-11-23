import type { Metadata } from "next";
import PackageComparison from "@/components/PackageComparison";

export const metadata: Metadata = {
  title: "Packages · Itivas Quotation Studio",
};

export default function PackagesPage() {
  return <PackageComparison />;
}
