import { z } from "zod";

/** Strip spaces/dashes and a leading +91 / 91 / 0 from an Indian mobile number. */
export function cleanMobile(value: string): string {
  const digits = value.replace(/[\s-]/g, "");
  if (digits.length > 10) return digits.replace(/^(\+?91|0)/, "");
  return digits;
}

export const FLAT_TYPES = ["1 BHK", "2 BHK", "3 BHK", "4 BHK", "Villa / Other"] as const;

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required."),
  phone: z
    .string()
    .trim()
    .min(1, "Mobile number is required.")
    .refine((v) => /^[6-9]\d{9}$/.test(cleanMobile(v)), "Enter a valid 10-digit mobile number."),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]),
  project: z.string().trim(),
  address: z.string().trim(),
  flatType: z.string().trim().min(1, "Select the flat type."),
  area: z.string().trim().regex(/^\d{0,5}$/, "Use numbers only (sq ft)."),
});

export type ClientForm = z.infer<typeof clientSchema>;

export const emptyClient: ClientForm = {
  name: "",
  phone: "",
  email: "",
  project: "",
  address: "",
  flatType: "3 BHK",
  area: "",
};
