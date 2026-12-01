# Itivas Quotation Studio: plan to go live

**Stack: MongoDB Atlas (database) + Vercel (hosting) + Cloudinary (plan pictures) + Auth.js (staff login) + Claude Haiku (plan reading).**

Goal: the Itivas team (staff and the admin) log in from any laptop or phone, make quotes that are saved centrally, share a PDF with the client, and read plans with AI. Today everything lives in one browser (`localStorage`, key `itivas-quote-v2`), with no login.

## What stays as it is

- The whole quotation flow, the layout engine (`lib/placement.ts`) and the screens. They run in the browser and need no server changes.
- `useQuote()` keeps its shape (`q`, `update`, `reset`), so no screen needs to change when saving moves to a database.
- The PDF page (`/quote/print`) and its print styles. The PDF route keeps loading the page with the quote injected, as it does now.

## Decisions

| # | Decision | Answer |
|---|---|---|
| 1 | How staff log in | **Email and password** kept by the app, limited to the staff list the admin keeps. Passwords are stored only as hashes; the admin resets a forgotten one. (Changed on 2026-12-01 from Google sign-in, to need less outside setup.) |
| 2 | Who can see what | **Admin sees every quote. Staff see only the quotes they created.** |
| 3 | Client access | A **Share button** that sends the client a greeting message plus the PDF directly (see phase 6). |
| 4 | AI budget | A **daily limit of plan reads per person**: a default set in an environment variable, with a custom limit per person that the admin can set. |
| 5 | Vercel plan | **Free (Hobby)**. See "Vercel free plan: what to know" below. |
| 6 | Domain | Still open. e.g. `quote.itivas.com`; the free `*.vercel.app` address works until then. |
| 7 | Real pricing, package contents, terms | Still open. Confirm they match `lib/catalog.ts` and the default terms. |

Assumption to confirm: the Internal sheet (cost figures) is shown to the admin only, even on a staff member's own quote.

## How each piece is used

- **MongoDB Atlas**: collections `users`, `quotes`, `usage`, `aiLog`. Region Mumbai (ap-south-1) to match the Vercel region (Mumbai, `bom1`).
- **Vercel**: runs the app and the API routes as serverless functions. Production and preview deployments, environment variables per environment.
- **Cloudinary**: stores plan pictures. Browser uploads go straight to Cloudinary with a signature from our server (so they bypass Vercel's ~4.5 MB request limit). Pictures are stored as private/authenticated and shown through short-lived signed URLs.
- **Auth.js**: login sessions. Every page and every `/api/*` route checks the session.

## Phases

### Phase 1. Foundations (about 1 day)
**Status: code done** (database helper, `/api/health`, `.env.example`, CI with a MongoDB test service, `vercel.json`). **Needs you:** create the Atlas cluster and the Vercel project; steps are in SETUP.md.

- Create the Atlas cluster (free tier is enough to start; staging and production databases kept separate) and the Vercel project connected to the repository. A Cloudinary account is optional.
- Environment variables: `MONGODB_URI`, `AUTH_SECRET`, `ADMIN_EMAILS`, `ADMIN_PASSWORD`. Optional: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `ANTHROPIC_API_KEY`, `APP_URL` (Vercel provides the address itself), `AI_DAILY_LIMIT`, `AI_MONTHLY_LIMIT`. Server-only values are never prefixed `NEXT_PUBLIC_`.
- Atlas access: use the Vercel and Atlas integration with a strong database user. If that is not used, allow all addresses because Vercel's addresses change.
- A cached MongoDB client (`lib/db.ts`) so serverless calls reuse one connection.
- CI: typecheck, lint and `npm test` on every push.
- Done when: a preview deployment opens and `/api/health` reports the database as reachable.

### Phase 2. Staff login (about 1 to 2 days)
**Status: code done** (email and password since 2026-12-01): sign-in page, staff list, `ADMIN_EMAILS` with a first `ADMIN_PASSWORD`, admin Staff page with temporary passwords, a Password page, a pause after repeated wrong tries, request guard (`proxy.ts`), and a login check inside the PDF and plan-reading routes. A live server with missing settings stays closed.

- Auth.js with the Credentials provider. Only people in `users` with the right password can sign in; the admin adds and removes staff, sets temporary passwords, each person's role (`staff` or `admin`) and their custom daily AI limit.
- The guard sends logged-out visitors to `/login` for every page and `/api/*` route, except the print page the PDF maker opens.
- Done when: a logged-out visit to `/quote/rooms` or `POST /api/read-plan` is refused, and a wrong password or an unlisted email cannot get in.

### Phase 3. Saving quotes centrally (about 3 to 4 days) — code done, tested with a throwaway MongoDB
`quotes` document:

```
{
  _id, ref: "ITV-261201-K7M4", // unique index; date and random characters, no running count (lib/ref.ts)
  ownerId, clientName, project, phone,
  status: "draft" | "issued" | "accepted" | "lost",
  rev, total,
  data: { ...Quote without the plan image },
  plan: { publicId, width, height },
  version,                      // bumped on every save, for conflict checks
  createdAt, updatedAt
}
```
Indexes: `ref` (unique), `updatedAt`, and `clientName` for search.
- API: `GET /api/quotes`, `POST /api/quotes`, `GET/PUT/DELETE /api/quotes/[id]`. `PUT` carries the `version` it was based on and runs as `findOneAndUpdate({ _id, version })`; if nothing matches, someone else saved first and the browser gets a clear "changed elsewhere, reload" message.
- Because there are no database-side access rules, every route checks the session and role in code. For `staff` every quote query is filtered by `ownerId` (list, open, save, duplicate, delete, PDF and share), so a staff member cannot open another person's quote even by guessing its id. For `admin` there is no filter. The Internal sheet and cost fields are removed from responses for `staff`.
- `lib/store.ts`: keep the in-memory working copy and the same hook. Add a debounced autosave (about 1.5 s after the last edit), a "Saved / Saving… / Not saved" badge, and a retry when the connection drops. Keep `localStorage` only as an offline safety copy.
- New page `/quotes`: list with search by client, ref and status, "New quote", "Open", "Duplicate". The existing steps open one quote at `/quote/...?id=...`.
- One-time button "Import quotes from this browser" so quotes already made in `localStorage` are not lost.
- Done when: a quote made on a laptop opens on a phone, a staff login sees only its own quotes while the admin sees all, and two people editing the same quote get the "changed elsewhere" message instead of overwriting each other.

### Phase 4. Plan pictures in Cloudinary (about 1 to 2 days) — code done. As built: signed browser upload, the quote keeps the picture's https link (random unguessable name, not a short-lived signed link; tighten with authenticated delivery if needed), plan reading still sends a shrunken copy from the browser until phase 5
- Today `Quote.plan` is a `/samples` path or a data URL. In the browser, shrink the picture first (long side about 2000 px), ask `POST /api/upload-sign` for a signature, upload straight to Cloudinary, and keep only its `publicId` in the quote.
- Show it through short-lived signed URLs returned by the API. Sample plans in `/public/samples` stay as they are.
- `/api/read-plan` receives the `publicId`, fetches the image from Cloudinary with the server's credentials and sends it to Haiku, so the browser never needs to post a large body to Vercel.
- Done when: quote documents hold no image data, quotes load fast, and a plan link copied from the browser stops working after it expires.

### Phase 5. Protect the two API routes (about 2 days) — code done. As built: plan reads counted per person per day (India midnight) in `usage`, own limit overrides AI_DAILY_LIMIT, optional AI_MONTHLY_LIMIT, failed calls refunded, each read logged in `aiLog`, "reads left today" shown on the Plan step; PDF takes its page address from APP_URL, uses @sparticuz/chromium on Vercel, limit 30 PDFs per person per hour (PDF_HOURLY_LIMIT). Not done: the PDF still prints the browser's copy of the quote (not re-loaded from the database), and the real Vercel PDF run is untested
`/api/read-plan` (AI):
- Login required; accept only JPG/PNG/WebP up to a set size; a daily limit per person counted in `aiUsage` (default from the `AI_DAILY_LIMIT` environment variable, overridden by the person's own limit in `users`; the admin is not exempt unless their own limit is set higher), plus an optional overall `AI_MONTHLY_LIMIT`; the screen shows how many reads are left today; log each call (user, tokens, cost); Haiku only; set `maxDuration` explicitly; clear error messages.
- Key stays on the server only.

`/api/pdf` (Chrome on Vercel):
- Use `@sparticuz/chromium` with `puppeteer-core` when running on Vercel (`process.env.VERCEL`), and the locally installed Chrome in development as now. List both in `serverExternalPackages` in `next.config.ts`. Set a larger memory size and `maxDuration` (about 60 s) for this route.
- Login required. Build the page address from the `APP_URL` setting (or, on Vercel, the project's own address that Vercel provides), never from the request's own host header (a forged header could point the server's browser at another site).
- Load the quote from the database by id instead of trusting the browser's copy, and replace the plan with a signed Cloudinary URL before injecting it into the page, so the print page needs no change.
- Vercel's Deployment Protection can block the function fetching its own page on preview deployments; production on the real domain is fine, or use the protection-bypass token for previews.
- Each request runs on its own instance, so the "two PDFs at once" limit becomes a per-user rate limit.
- Done when: the PDF downloads from a real Vercel deployment with the logo, margins and no blank spaces, and a forged request is refused.

### Phase 6. Share button: greeting plus PDF to the client (about 1 to 2 days) — code done. As built: Share on the Quotation step opens an editable greeting; phone uses the share sheet with the PDF attached, laptop saves the PDF, copies the greeting and opens WhatsApp Web; each share is logged on the quote and sets status Issued. Not built: admin-editable default greeting (fixed template in lib/share.ts); phone share not tried on a real phone
- A **Share** button on the Quotation step. It makes the PDF (the same server route as Download PDF), then:
  - **On a phone:** opens the phone's share sheet with the PDF file and a greeting message attached, so the staff member picks WhatsApp (or email) and the client's chat and sends it. (Web Share API with a file; supported by current Android and iOS browsers.)
  - **On a laptop:** downloads the PDF and opens WhatsApp Web to the client's number from the quote (`wa.me/<phone>?text=...`) with the greeting filled in, ready to attach the file. The greeting is also copied.
- The greeting is a short template with the client's name, package, total and the staff member's name, editable before sending and editable by the admin as the default text. Example: "Hello {client}, thank you for your time. Please find your {package} package quotation ({ref}) attached. Total {total} incl. GST. Happy to help with any changes. - {staff}, Itivas Interiors".
- Each share is logged on the quote (who, when, how) and moves its status to `issued`.
- Sending automatically from the server with no tap, either by WhatsApp Business API or by email, is possible later but needs an approved business account or an email provider (and, for WhatsApp, pre-approved message templates). It is not in this plan.
- Done when: from a phone, one tap on Share lands the PDF and greeting in the client's WhatsApp chat ready to send, and the quote shows it as shared.

### Phase 7. Business content (about 1 to 2 days, admin involved) — admin Settings page built (prices, taglines, GST, terms; admin only, saved in the `settings` collection, new quotations pick them up). Item lists and sizes are still in lib/catalog.ts. Still waiting on Itivas to enter the real values: real prices (now placeholders: Gold 4,99,000 / Diamond 7,99,000 / Platinum 11,99,000 in lib/catalog.ts), item lists and sizes, GST rate (18% now), real terms and validity (placeholder in lib/samples.ts), and whether the Internal sheet is admin-only
- Confirm package prices, item lists, GST and terms (decision 7).
- Optional later: move the catalog (items, prices, terms) into a collection with an admin-only editing screen, so changing a price needs no developer.

### Phase 8. Operations (about 1 day) — written up in OPERATIONS.md (backups, uptime check, domain, plan, privacy, keys: steps for you); basic security headers added in next.config.ts. Sentry not added (needs your account)
- Atlas backups switched on and a test restore (the free tier has limited backup options, so use a paid tier before relying on it for client data).
- Error tracking (Sentry) and an uptime check on `/api/health`.
- Domain and HTTPS on Vercel, redirect to the main address.
- A privacy note: client phone and address are personal data, access is limited to staff, and old quotes can be deleted on request.

### Phase 9. Test and launch (about 2 days)
- Two devices editing at once, and offline then back online.
- Phone widths on every step, including the new tabs and door/window dragging.
- A real Haiku read on 5 or more real plans (including Brigade Gateway and Trump Tower) and a Platinum run on one of them.
- PDF from the live deployment: margins, no blank spaces, logo, and a long quote of 10 or more pages.
- Pilot with 2 to 3 staff for a week before everyone moves over.

## Vercel free plan: what to know

You chose the free Hobby plan. Honest caveats, so you can decide with full information:

- **Terms:** Vercel's terms limit Hobby to personal, non-commercial use. This is a tool for running a business, so strictly it needs Pro, and Vercel can suspend a Hobby project used commercially. Everything in this plan also works on Pro, so upgrading later changes only the bill, not the code.
- **Limits are tighter:** shorter function run time and less memory than Pro, and a smaller usage allowance. The PDF function (Chrome) is the one most likely to hit them, so it gets tested first in phase 5. If it does not fit, the fallback is to move only the PDF route to a small separate service, or to upgrade.
- **Other Hobby limits that matter here:** the roughly 4.5 MB request body limit (already handled by direct Cloudinary uploads) and a monthly cap on function use and bandwidth. I have not re-checked the current numbers, so verify them on Vercel's pricing page before launch.
- **Preview deployments** can be password-protected by default, which can block the PDF function from loading its own page; test on the production address.

## Rough total
About 2 to 3 weeks of build and test for one developer, plus the admin's time on the decisions. Running cost is typically Vercel (free for now, Pro later if needed), Atlas (free to a small paid tier), Cloudinary (free tier is likely enough at first), a few cents per AI plan read, and the domain. Treat all costs as estimates and check current pricing.

## Risks
- **PDF on Vercel free**: running Chrome in a serverless function works but is the fiddliest step (memory, time limit, package size), and Hobby limits are tighter. Mitigation: build and test it on a real deployment early in phase 5.
- **Hobby plan terms**: commercial use is not allowed on Hobby, so the project could be suspended. Mitigation: plan to move to Pro before real client use.
- **Two people overwrite a quote**: mitigated by the `version` check in phase 3.
- **Access rules live only in code**: every route must check the session and role. Mitigation: one shared helper used by all routes, and a test that logged-out calls are refused and that one staff member cannot read or change another's quote.
- **AI bill or abuse**: mitigated by login, limits and logging in phase 5.
- **Plan reading accuracy on real plans is not yet measured**: a person still checks each room (the app already flags rooms read by AI). Phase 9 measures it.
- **Lost quotes while moving**: mitigated by the import button and keeping the `localStorage` safety copy.
