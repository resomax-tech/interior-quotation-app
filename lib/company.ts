import { z } from "zod";

/** The company details printed on quotations and used in messages. The admin changes them on the Settings page. */
export interface Company {
  /** full legal name, printed at the foot of the quotation */
  name: string;
  /** short name used in the WhatsApp message and in PDF file names */
  brand: string;
  /** the line under the signature box ("For ...") and the heading of the WhatsApp summary */
  signoff: string;
  address: string;
  phones: string;
  email: string;
  web: string;
}

export const defaultCompany = (): Company => ({
  name: "Itivas Interiors (OPC) Private Limited",
  brand: "Itivas Interiors",
  signoff: "Itivas Interiors & Exteriors",
  address:
    "4th Floor, Vipra Sai Pallavi Arcade, Beside Westside Hotel, Patrika Nagar, Madhapur, Hyderabad - 500081",
  phones: "+91 98666 66987 | +91 96528 28600",
  email: "info@itivas.com",
  web: "www.itivas.com",
});

/**
 * The picture to show for a saved logo setting: "" (and the older value "default") is the app's own default logo (public/logo.svg),
 * otherwise the saved link or picture. Only this logo changes on the Settings page; the browser-tab icon (app/icon.svg, app/favicon.ico) is fixed.
 */
export const logoSrc = (v: string) => (!v || v === "default" ? "/logo.svg" : v);

const line = (max: number) => z.string().trim().max(max);
export const CompanyZ = z.object({
  name: line(120),
  brand: line(60),
  signoff: line(120),
  address: line(300),
  phones: line(120),
  email: line(120),
  web: line(120),
});
