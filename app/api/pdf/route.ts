import fs from "node:fs";
import { NextResponse } from "next/server";
import puppeteer from "puppeteer-core";
import { CompanyZ } from "@/lib/company";
import { dbConfigured } from "@/lib/db";
import { dayKey, takeSlot } from "@/lib/limits";
import { requireUser } from "@/lib/session";
import { fitPages } from "@/lib/pdfFit";
import { PAGE_MM } from "@/lib/pdfLayout";
import { quoteNo } from "@/lib/share";

export const runtime = "nodejs";
export const maxDuration = 120;

/** PDFs one person may make per hour (counted only when there is a database). */
const PDF_PER_HOUR = Number(process.env.PDF_HOURLY_LIMIT) || 30;

const COMPANY = "itivas-company";
const LOGO = "itivas-logo"; // the logo to print, set the same way
const KEY = "itivas-print"; // the print page reads the quotation to draw from this session key (lib/store.ts); the PDF maker's own browser, nothing of the user's

/** The browser to draw the PDF with: CHROME_PATH if set, otherwise Chrome or Edge in their usual places. */
function findBrowser(): string | undefined {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

const fail = (status: number, message: string) =>
  NextResponse.json({ message }, { status });

/** Turns the quotation page into a clean A4 PDF: no browser header or footer, no buttons, no page chrome. */
export async function POST(req: Request) {
  const who = await requireUser();
  if ("error" in who) return who.error;
  let quote: unknown;
  let logo = "";
  let company = "";
  try {
    const body = (await req.json()) as {
      quote?: unknown;
      logo?: unknown;
      company?: unknown;
    };
    const co = CompanyZ.safeParse(body.company);
    if (co.success) company = JSON.stringify(co.data);
    quote = body.quote;
    // only a web link or a small uploaded picture is passed on to the page that is printed
    if (
      typeof body.logo === "string" &&
      body.logo.length <= 400_000 &&
      (body.logo === "none" ||
        body.logo === "default" ||
        /^https:\/\/\S+$/.test(body.logo) ||
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.logo))
    )
      logo = body.logo;
  } catch {
    return fail(400, "Send JSON with a quote.");
  }
  if (!quote || typeof quote !== "object")
    return fail(400, "Send JSON with a quote.");

  // The page to print is always on this app's own address: APP_URL, or on Vercel the project's main address,
  // which Vercel provides. It is never taken from the request's headers.
  const onVercel = !!process.env.VERCEL;
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configured = (
    process.env.APP_URL || (vercelHost ? `https://${vercelHost}` : "")
  ).replace(/\/+$/, "");
  if (!configured && (onVercel || process.env.NODE_ENV === "production"))
    return fail(503, "APP_URL is not set on this server.");
  const origin = configured || new URL(req.url).origin;

  // the hourly limit protects the live site; while developing, every preview makes a PDF, so it is not applied
  if (dbConfigured() && process.env.NODE_ENV === "production") {
    const hour = new Date().toISOString().slice(0, 13);
    if (
      !(await takeSlot(`pdf:${who.user.id}:${dayKey()}:${hour}`, PDF_PER_HOUR))
    )
      return fail(429, "Too many PDFs this hour. Please wait a little.");
  }

  let browser;
  try {
    if (onVercel) {
      const { default: chromium } = await import("@sparticuz/chromium");
      browser = await puppeteer.launch({
        args: chromium.args,
        executablePath: await chromium.executablePath(),
        headless: true,
      });
    } else {
      const executablePath = findBrowser();
      if (!executablePath)
        return fail(
          501,
          "No Chrome or Edge was found on the server. Set CHROME_PATH in .env.local to your Chrome or Edge location.",
        );
      browser = await puppeteer.launch({
        executablePath,
        headless: true,
        args: ["--no-sandbox"],
      });
    }
  } catch {
    return fail(500, "The PDF maker could not start. Please try again.");
  }
  try {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(
      (k, v, lk, lv, ck, cv) => {
        window.sessionStorage.setItem(k, v);
        if (lv) window.sessionStorage.setItem(lk, lv);
        if (cv) window.sessionStorage.setItem(ck, cv);
      },
      KEY,
      JSON.stringify(quote),
      LOGO,
      logo,
      COMPANY,
      company,
    );
    // measure at the real page: print styles and the printable width of A4 (188 mm)
    await page.setViewport({ width: 710, height: 1000 });
    await page.emulateMediaType("print");
    await page.goto(`${origin}/quote/print`, {
      waitUntil: "networkidle0",
      timeout: 60000,
    });
    await page.waitForSelector("#quotation", { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    // the margins come from the PDF itself so every page has them, not only the first and last
    await page.addStyleTag({
      content:
        "@page{size:A4;margin:10mm 11mm 16mm !important}.sheet{padding:0 !important;box-shadow:none !important}",
    });
    // size every room page from real heights; if this fails the layout from the estimates is used
    try {
      await page.evaluate(async () => {
        await Promise.all(
          Array.from(document.images).map((im) =>
            im.complete
              ? 0
              : new Promise((r) => {
                  im.onload = im.onerror = () => r(0);
                }),
          ),
        );
      });
      await page.evaluate(fitPages, PAGE_MM);
    } catch {}
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<div></div>",
      footerTemplate: footer(quote, company),
      margin: { top: "10mm", bottom: "16mm", left: "11mm", right: "11mm" },
    });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return fail(500, "The PDF could not be made. Please try again.");
  } finally {
    await browser?.close();
  }
}

const esc = (v: unknown) =>
  String(v ?? "")
    .slice(0, 80)
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The line at the foot of every page: the quotation number and the company on the left, the page number on the right. */
function footer(quote: unknown, companyJson: string) {
  let brand = "";
  try {
    brand = (JSON.parse(companyJson || "{}") as { brand?: string }).brand ?? "";
  } catch {}
  const q = quote as { ref?: string; rev?: string; showHistory?: boolean };
  const left = [q.ref && quoteNo({ ...q, ref: q.ref, rev: q.rev ?? "" }), brand]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  return `<div style="width:100%;padding:0 11mm;font-size:9px;color:#6b7280;font-family:Arial,sans-serif;display:flex;justify-content:space-between;border-top:0.5px solid #d6d0c7;padding-top:3px;margin:0 0 5mm">
    <span>${left}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
}
