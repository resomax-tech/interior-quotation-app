import type { GrayImage } from "@/lib/roomFill";

export interface PlanGray {
  gray: GrayImage;
  /** Plan pixels per grey-image pixel (the grey picture is a smaller copy of the plan). */
  factor: number;
}

const cache = new Map<string, Promise<PlanGray>>();
const MAX_SIDE = 800;

/** Loads a plan picture as a smaller grey-scale copy, for finding room outlines. Cached per picture. */
export function loadPlanGray(src: string, planWidth: number): Promise<PlanGray> {
  let found = cache.get(src);
  if (!found) {
    found = new Promise<PlanGray>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const width = Math.max(1, Math.round(img.naturalWidth * k));
        const height = Math.max(1, Math.round(img.naturalHeight * k));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          reject(new Error("Canvas is not available."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const rgba = ctx.getImageData(0, 0, width, height).data;
        const data = new Uint8Array(width * height);
        for (let i = 0; i < data.length; i++) {
          data[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
        }
        resolve({ gray: { data, width, height }, factor: planWidth / width });
      };
      img.onerror = () => reject(new Error("The plan picture could not be read."));
      img.src = src;
    });
    cache.set(src, found);
    found.catch(() => cache.delete(src));
  }
  return found;
}
