import type { Metadata } from "next";
import PlanStep from "@/components/PlanStep";

export const metadata: Metadata = {
  title: "Floor plan · Quotation Studio",
};

export default function PlanPage() {
  return <PlanStep />;
}
