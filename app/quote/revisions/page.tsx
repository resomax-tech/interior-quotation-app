import type { Metadata } from "next";
import RevisionsStep from "@/components/RevisionsStep";

export const metadata: Metadata = { title: "Revisions · Quotation Studio" };

export default function RevisionsPage() {
  return <RevisionsStep />;
}
