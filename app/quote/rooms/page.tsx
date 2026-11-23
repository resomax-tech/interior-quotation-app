import type { Metadata } from "next";
import RoomsStep from "@/components/RoomsStep";

export const metadata: Metadata = {
  title: "Rooms · Quotation Studio",
};

export default function RoomsPage() {
  return <RoomsStep />;
}
