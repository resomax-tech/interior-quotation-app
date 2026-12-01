# Setting up login and the database

The code for the database connection, email and password sign-in, the staff list and the login guard is in place. It needs a database and a few settings. Nothing below is stored in the code: every secret goes into environment variables.

## What happens without these settings

- **On your own machine** (`npm run dev`, no settings): the app runs open, as before, with no login. The Staff page shows "database is not set up".
- **On a live server** (Vercel, or any production build) with the login settings missing: the whole site answers "Login is not set up on this server yet" and nothing opens. It never falls back to open.

## 1. MongoDB Atlas (database)

1. Create a free account at mongodb.com/atlas and a free cluster. Choose the **Mumbai (ap-south-1)** region.
2. Database Access: add a database user with a strong password (read and write to any database is fine).
3. Network Access: Vercel's addresses change, so either connect through the **Vercel integration** (Vercel project > Storage / Integrations > MongoDB Atlas), or allow `0.0.0.0/0` and rely on the strong password.
4. Connect > Drivers > copy the connection string. Replace `<password>`. This is `MONGODB_URI`.

## 2. Sign-in

Staff sign in with their email and a password. No outside sign-in service is needed.

1. Make a random secret for sessions. This prints one to copy: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. This is `AUTH_SECRET`.
2. Choose the email of the first admin (`ADMIN_EMAILS`) and a first password of at least 8 characters (`ADMIN_PASSWORD`). On a live site use a long one that is not a common word or pattern: anyone can open the sign-in page.

## 3. Environment variables

Put these in `.env.local` for your machine, and add the same names in Vercel under Project > Settings > Environment Variables (Production and Preview):

| Name | Value |
|---|---|
| `MONGODB_URI` | the Atlas connection string |
| `MONGODB_DB` | `itivas` (use a different name for staging) |
| `AUTH_SECRET` | the random secret |
| `ADMIN_EMAILS` | your email (comma separated for more than one). These are added as admins the first time they sign in. |
| `ADMIN_PASSWORD` | the first password for those emails, at least 8 characters. It stops working for a person once they have their own password. |
| `AI_DAILY_LIMIT` | optional: plan reads per person per day, e.g. `10` |
| `ANTHROPIC_API_KEY` | optional: for "Read my plan". Without it, rooms are typed in by hand. |
| `APP_URL` | optional on Vercel, which provides the address itself. Set it on any other server, or to use a different address for PDFs. No slash at the end. |

Plan pictures (optional): create a free Cloudinary account, then copy the Cloud name, API key and API secret from its dashboard into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Uploaded plans then live in Cloudinary (folder itivas/plans) and the quotation keeps only a link. Without these, plans stay inside the quotation.

## 4. Vercel

1. Import the repository in Vercel. Framework: Next.js (detected). `vercel.json` already picks the Mumbai region.
2. Add the environment variables above, then deploy.
3. Open `https://YOUR-DOMAIN/api/health`. You should see `"database":"ok"` and `"login":"set up"`.
4. Open the site: you are sent to the sign-in page. Sign in with the email you put in `ADMIN_EMAILS` and the `ADMIN_PASSWORD`.
5. Open the account button (top right), click **Change password** and choose your own. You can then delete `ADMIN_PASSWORD` from Vercel.
6. In the same menu, click **Staff** and add your team: their email and a temporary password to send them. Admins see every quotation; staff see only their own (quotes are saved in the database as people work).

The app address comes from Vercel's "system environment variables", which are on by default. If the PDF button says `APP_URL is not set`, set `APP_URL`.

## Notes and limits

- Removing or turning off a person, or giving them a new password, signs them out within about 5 minutes.
- There is no "forgot password" email. An admin sets a new password on the Staff page.
- If the only admin forgets their password: add a second email to `ADMIN_EMAILS`, set `ADMIN_PASSWORD`, redeploy, sign in with that email, and set the first person's password on the Staff page.
- After 8 wrong tries for an email from one place, sign-in pauses for up to 15 minutes.
- The last active admin cannot be removed, turned off or demoted.
- The Vercel free (Hobby) plan is for non-commercial use; see DEPLOY_PLAN.md.
- With the database set up, quotes save to the server a moment after each edit (the header shows Saved / Saving / Not saved). If two devices change the same quote, the person chooses to load the latest or keep theirs. Quotes made earlier in a browser appear under a "Move them to the server" button on the start screen. Without a database, quotes stay in that browser.
