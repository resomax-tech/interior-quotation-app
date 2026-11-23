import { z } from "zod";
import { getDb } from "./db";
import { CompanyZ, defaultCompany, type Company } from "./company";
import { DEFAULT_TERMS } from "./samples";

/** The few things the admin can change without a developer. Item lists stay in the catalog code. */
export interface Settings {
  tiers: Record<
    "gold" | "diamond" | "platinum",
    { price: number; tagline: string }
  >;
  gstPct: number;
  terms: string;
  company: Company;
  /** "" = the built-in logo, "none" = no logo; otherwise an https link or a small uploaded picture (data URL) */
  logoUrl: string;
}

export const defaultSettings = (): Settings => ({
  tiers: {
    gold: {
      price: 499000,
      tagline: "Great choice for rentals or budget friendly starter homes.",
    },
    diamond: {
      price: 799000,
      tagline:
        "Ideal option for families needing style, storage, lasting comfort.",
    },
    platinum: {
      price: 1199000,
      tagline: "Best pick for luxury homes seeking top finishes, exclusivity.",
    },
  },
  gstPct: 18,
  terms: DEFAULT_TERMS,
  logoUrl: "",
  company: defaultCompany(),
});

const Tier = z.object({
  price: z.number().int().min(0).max(1_000_000_000),
  tagline: z.string().trim().max(80),
});
export const SettingsZ = z.object({
  tiers: z.object({ gold: Tier, diamond: Tier, platinum: Tier }),
  gstPct: z.number().min(0).max(100),
  terms: z.string().max(20000),
  company: CompanyZ,
  logoUrl: z
    .string()
    .max(400_000)
    .refine(
      (v) =>
        v === "" ||
        v === "none" ||
        v === "default" ||
        /^https:\/\/\S+$/.test(v) ||
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
      "The logo must be an https link or an uploaded png, jpg or webp picture.",
    ),
});

async function col() {
  return (await getDb()).collection<{ _id: string } & Partial<Settings>>(
    "settings",
  );
}

/** What is saved, filled in with the built-in values for anything not saved yet. */
export async function getSettings(): Promise<Settings> {
  const d = defaultSettings();
  const saved = await (await col()).findOne({ _id: "app" });
  const p = SettingsZ.safeParse({
    ...d,
    ...saved,
    tiers: { ...d.tiers, ...saved?.tiers },
    company: { ...d.company, ...saved?.company },
  });
  return p.success ? p.data : d;
}

/** Saves new settings. Returns null if they are not valid. */
export async function saveSettings(
  raw: unknown,
  by: string,
): Promise<Settings | null> {
  const p = SettingsZ.safeParse(raw);
  if (!p.success) return null;
  await (
    await col()
  ).replaceOne(
    { _id: "app" },
    { _id: "app", ...p.data, updatedAt: new Date(), updatedBy: by } as never,
    { upsert: true },
  );
  return p.data;
}
