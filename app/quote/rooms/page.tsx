import type { Metadata } from "next";
import RoomsStep from "@/components/RoomsStep";

export const metadata: Metadata = {
  title: "Rooms · Interior Quotation App",
};

export default function RoomsPage() {
  return <RoomsStep />;
}
