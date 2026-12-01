import type { Metadata } from "next";
import PlaceStep from "@/components/PlaceStep";

export const metadata: Metadata = {
  title: "Place units · Interior Quotation App",
};

export default function PlacePage() {
  return <PlaceStep />;
}
