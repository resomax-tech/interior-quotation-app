# Launch checklist

Do these in order on the real services. Tick each one. Setup steps are in SETUP.md, upkeep in OPERATIONS.md.

## A. Before the first test
- [ ] MongoDB Atlas cluster created, `MONGODB_URI` set in Vercel.
- [ ] `AUTH_SECRET`, `ADMIN_EMAILS`, `ADMIN_PASSWORD` set.
- [ ] Optional: Cloudinary keys set. `ANTHROPIC_API_KEY` set, with a spending limit on the key.
- [ ] If `APP_URL` is set, it is the real address, with no slash at the end (Vercel needs none).
- [ ] Deployed to Vercel. `https://<address>/api/health` shows `"ok": true` and `"database": "ok"`.

## B. Sign-in and access
- [ ] Open the address signed out: you are sent to the sign-in page, not the app.
- [ ] Sign in with the admin email and `ADMIN_PASSWORD`: the start screen opens and shows "admin". Change the password from the account menu (top right).
- [ ] A wrong password, and an email that is NOT on the Staff list, are refused.
- [ ] Add a staff member on the Staff page. They can sign in with the temporary password and change it. Turn them off: they are locked out within about 5 minutes.
- [ ] Staff sees only their own quotations. Admin sees all, with a "Created by" column.
- [ ] Staff cannot open `/admin/users` or `/admin/settings` (sent back to the start screen).

## C. Settings
- [ ] On Settings, enter the real package prices, taglines, GST and terms. Save.
- [ ] Start a new quotation as staff: it starts with those prices, GST and terms.
- [ ] The Packages page shows the new prices.

## D. A full quotation, on a laptop
- [ ] New quotation, fill the client's details (use a test client with your own number).
- [ ] Upload a plan picture. It shows afterwards, and in Cloudinary under `itivas/plans`.
- [ ] Read my plan with AI: rooms appear. The "reads left today" number goes down by one.
- [ ] Check the rooms, place the units, open the Quotation step. Prices, GST and total look right.
- [ ] Header shows Saved. Reload the page: nothing is lost.
- [ ] Open the same quotation on another device or browser: it opens. Change it in both: the second one asks to load the latest or keep yours.
- [ ] Download PDF: logo, margins, plan and units all look right, no blank pages.

## E. Share, on a phone
- [ ] Open the app on a phone and sign in.
- [ ] Share > Send PDF and message: the share sheet opens with the PDF and greeting. Send to yourself on WhatsApp. The PDF opens.
- [ ] The quotation shows as shared, and its status is Issued.
- [ ] On a laptop: Share saves the PDF and opens WhatsApp Web with the greeting.
- [ ] The rooms, units, doors and windows screens are usable by thumb on a small screen.

## F. Limits and safety
- [ ] Set your own AI limit to 1 on the Staff page. Read a second plan: you get the "used all your reads" message. Set it back.
- [ ] The PDF works from a signed-in staff account, and is refused when signed out: `curl -X POST https://<address>/api/pdf` does not return a PDF (it answers 401, or sends you to the sign-in page).
- [ ] Browser address bar shows HTTPS and the padlock.

## G. Data and recovery
- [ ] Move an old browser quotation to the server with "Move them to the server". It gets a new number.
- [ ] Backup is on (or a manual export done) and one restore was tested.
- [ ] Uptime monitor on `/api/health` is running and you have received its test alert.

## H. Go live
- [ ] Real prices and terms entered, and someone at Itivas has read a full sample quotation PDF end to end.
- [ ] Staff have been shown: New quotation, Plan, Rooms, Units, Quotation, Share.
- [ ] Every test quotation is deleted from the start screen.
- [ ] Vercel plan is Pro (the free plan is for non-commercial use only).
- [ ] Give staff the address. Keep this list for the next release.
