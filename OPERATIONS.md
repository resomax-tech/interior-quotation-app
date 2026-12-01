# Running Itivas Quotation Studio

Steps only you can do (they need your accounts). Do them once, in this order.

## 1. Backups (MongoDB Atlas)
- The free cluster (M0) has **no automatic backups**. Before real client quotations go in, move to a paid cluster (M10 or higher) and switch on **Cloud Backup** (Atlas: Backup tab).
- Until then, export regularly: Atlas > Database > Browse Collections > `quotes` > Export, or run `mongodump` with the connection string.
- **Test a restore once** into a separate cluster or database, and open one restored quotation, so you know it works before you need it.
- Keep the Atlas database user's password only in Vercel's environment settings.

## 2. Uptime check
- Create a free monitor (for example UptimeRobot or Better Stack) on `https://<your-domain>/api/health`.
- It answers 200 when the database is reachable and 503 when not. It shows nothing about people or quotes.
- Send alerts to an email or phone that someone reads.

## 3. Error tracking (optional)
- Without it, errors are visible in Vercel > project > Logs (kept for a short time only).
- If you want alerts, create a Sentry account and tell me; adding it needs the project key (DSN) and a small code change.

## 4. Domain and HTTPS
- Vercel > project > Settings > Domains > add your domain. HTTPS is automatic.
- On Vercel the app finds its own address, so nothing else is needed. If you set `APP_URL` or `AUTH_URL`, change them to the new address.
- Make one address the main one and redirect the others to it (Vercel does this in the Domains screen).

## 5. Vercel plan
- The free Hobby plan is for non-commercial use only. A business quoting real clients should be on **Pro** (about US$20 per person per month at the time of writing; check the current price).

## 6. People and access
- Add each staff member's email and a temporary password on the Staff page. Remove people the day they leave; their sign-in stops within about five minutes.
- A forgotten password: set a new one with **Set password** on the Staff page.
- Keep at least two admins.

## 7. Client data (privacy)
- Quotations hold client name, phone, email and site address. Only signed-in staff can see them, and staff see only their own quotations. Admins see all.
- To delete a client's data on request: an admin opens the client's row on the start screen and presses Delete. This removes the quotation from the database.
- Backups keep deleted data until they expire. Tell the client that when you confirm deletion.
- Plan pictures uploaded to Cloudinary are separate: delete them in Cloudinary > Media Library > `itivas/plans` if asked.
- Share messages go through WhatsApp or the phone's share sheet, so WhatsApp's own privacy terms apply to what is sent.

## 8. Keys and secrets
- Never put keys in the code or in chat. They live in Vercel environment settings only: `MONGODB_URI`, `AUTH_SECRET`, `ADMIN_PASSWORD`, `ANTHROPIC_API_KEY`, `CLOUDINARY_API_SECRET`.
- If one leaks, create a new one in that service, update it in Vercel, redeploy, and delete the old one.
- Set a spending limit on the Anthropic key; the app also limits plan reads per person per day.
