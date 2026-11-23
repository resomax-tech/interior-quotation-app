# Setting up login and the database

The code for the database connection, Google sign-in, the staff list and the login guard is in place. It needs your accounts. Nothing below is stored in the code: every secret goes into environment variables.

## What happens without these settings

- **On your own machine** (`npm run dev`, no settings): the app runs open, as before, with no login. The Staff page shows "database is not set up".
- **On a live server** (Vercel, or any production build) with the login settings missing: the whole site answers "Login is not set up on this server yet" and nothing opens. It never falls back to open.

## 1. MongoDB Atlas (database)

1. Create a free account at mongodb.com/atlas and a free cluster. Choose the **Mumbai (ap-south-1)** region.
2. Database Access: add a database user with a strong password (read and write to any database is fine).
3. Network Access: Vercel's addresses change, so either connect through the **Vercel integration** (Vercel project > Storage / Integrations > MongoDB Atlas), or allow `0.0.0.0/0` and rely on the strong password.
4. Connect > Drivers > copy the connection string. Replace `<password>`. This is `MONGODB_URI`.

## 2. Google sign-in

1. Go to console.cloud.google.com, create a project (e.g. "Itivas Quotation").
2. APIs and Services > OAuth consent screen: User type **External**, app name "Itivas Quotation Studio", your email as support email. While in "Testing" only emails you add as test users can sign in; for staff with ordinary Gmail accounts, publish the app (it needs no sensitive scopes, only basic profile and email).
3. Credentials > Create credentials > OAuth client ID > Web application. Add these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google` (for development)
   - `https://YOUR-DOMAIN/api/auth/callback/google` (for the live site; use the `*.vercel.app` address until you have a domain)
4. Copy the client ID (`AUTH_GOOGLE_ID`) and client secret (`AUTH_GOOGLE_SECRET`).
5. Make a random secret for sessions: run `npx auth secret` (or `openssl rand -base64 32`). This is `AUTH_SECRET`.

## 3. Environment variables

Copy `.env.example` to `.env.local` for your machine, and add the same names in Vercel under Project > Settings > Environment Variables (Production and Preview):

| Name | Value |
|---|---|
| `MONGODB_URI` | the Atlas connection string |
| `MONGODB_DB` | `itivas` (use a different name for staging) |
| `AUTH_SECRET` | the random secret |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | from Google |
| `ADMIN_EMAILS` | your Google email (comma separated for more than one). These are always admins and can sign in before the staff list has anyone in it. |
| `AI_DAILY_LIMIT` | plan reads per person per day, e.g. `10` |
| `ANTHROPIC_API_KEY` | for plan reading |

Plan pictures: create a free Cloudinary account, then copy the Cloud name, API key and API secret from its dashboard into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Uploaded plans then live in Cloudinary (folder itivas/plans) and the quotation keeps only a link. Without these, plans stay inside the quotation as before. `APP_URL` is used from phase 5.

## 4. Vercel

1. Import the repository in Vercel. Framework: Next.js (detected). `vercel.json` already picks the Mumbai region.
2. Add the environment variables above, then deploy.
3. Open `https://YOUR-DOMAIN/api/health`. You should see `"database":"ok"` and `"login":"set up"`.
4. Open the site: you are sent to the sign-in page. Sign in with the email you put in `ADMIN_EMAILS`.
5. Click **Staff** (top right) and add your team's Google emails. Admins see every quotation; staff see only their own (quotes are saved in the database as people work).

## Notes and limits

- Removing or turning off a person signs them out within about 5 minutes.
- The last active admin cannot be removed, turned off or demoted.
- The Vercel free (Hobby) plan is for non-commercial use; see DEPLOY_PLAN.md.
- With the database set up, quotes save to the server a moment after each edit (the header shows Saved / Saving / Not saved). If two devices change the same quote, the person chooses to load the latest or keep theirs. Quotes made earlier in a browser appear under a "Move them to the server" button on the start screen. Without a database, quotes stay in that browser.
