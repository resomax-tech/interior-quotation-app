import type { Metadata } from "next";
import PlaceStep from "@/components/PlaceStep";

export const metadata: Metadata = {
  title: "Place units · Quotation Studio",
};

export default function PlacePage() {
  return <PlaceStep />;
}
