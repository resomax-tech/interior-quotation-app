import { createHash } from "node:crypto";

/** What the browser needs to upload one picture straight to Cloudinary. */
export interface UploadSign {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
}

/** Top folder for everything this app uploads. Change it with CLOUDINARY_FOLDER. */
export const rootFolder = () =>
  (process.env.CLOUDINARY_FOLDER || "itivas-quotations").replace(
    /^\/+|\/+$/g,
    "",
  );

/** A safe folder name: letters, digits, dash and underscore only. */
const slug = (s: unknown, fallback: string, max = 40) =>
  (typeof s === "string" ? s : "")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, max) || fallback;

/** The folder for one quotation's plan: <root>/<client name>/<date>/rev-<version>. */
export function planFolder(q: {
  client?: unknown;
  date?: unknown;
  rev?: unknown;
}): string {
  const date =
    typeof q.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.date)
      ? q.date
      : "no-date";
  return `${rootFolder()}/${slug(q.client, "unnamed-client")}/${date}/rev-${slug(q.rev, "A", 10)}`;
}
export const PLAN_FORMATS = "jpg,jpeg,png,webp";

/** Cloudinary's rule: sort the parameters, join as key=value with &, add the secret, take the SHA-1. */
export function signParams(
  params: Record<string, string | number>,
  secret: string,
): string {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(text + secret)
    .digest("hex");
}

export function cloudinaryConfig() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  return cloud && key && secret ? { cloud, key, secret } : null;
}

export function signUpload(
  q: { client?: unknown; date?: unknown; rev?: unknown } = {},
  now = Date.now(),
): UploadSign | null {
  const c = cloudinaryConfig();
  if (!c) return null;
  const timestamp = Math.floor(now / 1000);
  const folder = planFolder(q);
  const signature = signParams(
    { allowed_formats: PLAN_FORMATS, folder, timestamp },
    c.secret,
  );
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloud}/image/upload`,
    apiKey: c.key,
    timestamp,
    folder,
    allowedFormats: PLAN_FORMATS,
    signature,
  };
}
