import type { PlanImage } from "@/lib/quoteStore";

/** Sample floor plans from the Itivas meeting (files in public/samples). */
export const SAMPLE_PLANS: PlanImage[] = [
  { name: "3 BHK · 1455 sft · West facing", src: "/samples/plan-1.jpg", width: 1541, height: 1243 },
  { name: "3 BHK · 1640 sft", src: "/samples/plan-2.jpg", width: 1080, height: 1374 },
  { name: "2 BHK · with utility", src: "/samples/plan-3.jpg", width: 1080, height: 876 },
  { name: "3 BHK · with passage", src: "/samples/plan-4.jpg", width: 590, height: 885 },
  { name: "2 BHK · compact", src: "/samples/plan-5.jpg", width: 570, height: 830 },
  { name: "2 BHK + 3 BHK · typical floor", src: "/samples/plan-6.jpg", width: 727, height: 1600 },
  { name: "2 BHK · East facing house", src: "/samples/plan-7.jpg", width: 563, height: 588 },
];
