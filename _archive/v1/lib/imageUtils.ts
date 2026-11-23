import type { PlanImage } from "@/lib/quoteStore";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 1800;

/**
 * Read a floor plan image, shrink it so it saves comfortably on the device,
 * and return it as a JPEG data URL. Rejects with a readable message on failure.
 */
export async function fileToPlan(file: File): Promise<PlanImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (JPG, PNG or WEBP).");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("That image is larger than 20 MB. Please choose a smaller one.");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That image could not be opened."));
      el.src = url;
    });

    const ratio = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process the image.");
    ctx.fillStyle = "#ffffff"; // PNGs with transparency
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return {
      name: file.name.replace(/\.[^.]+$/, "") || "Uploaded plan",
      src: canvas.toDataURL("image/jpeg", 0.85),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
