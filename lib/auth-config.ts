import { PASSWORD_MIN } from "./password-rules";

/** True when sign-in and the staff list are set up: a session secret, and a database to keep the staff in. */
export const authConfigured = () =>
  !!(process.env.AUTH_SECRET && process.env.MONGODB_URI);

/**
 * With no login set up, the app runs open on a developer's machine, and refuses to run anywhere else
 * (a production build, or any Vercel deployment). A missing setting must never leave a live site open.
 */
export const localOpenMode = () =>
  !authConfigured() &&
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL;

/** Emails that are always admins; they can sign in before the staff list has anyone in it. */
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(/[,\s;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/**
 * ADMIN_PASSWORD: the first password for the emails in ADMIN_EMAILS. It works only until that person has a
 * password of their own. A short one is ignored, because it opens an admin account.
 */
export const adminPassword = () => {
  const p = process.env.ADMIN_PASSWORD ?? "";
  if (p && p.length < PASSWORD_MIN) {
    console.warn(
      `ADMIN_PASSWORD is shorter than ${PASSWORD_MIN} characters, so it is ignored.`,
    );
    return "";
  }
  return p;
};

/** Plan reads allowed per person per day unless the admin gives that person their own limit. */
export const defaultAiDailyLimit = () => {
  const n = Number(process.env.AI_DAILY_LIMIT);
  return Number.isFinite(n) &&
    n >= 0 &&
    process.env.AI_DAILY_LIMIT !== undefined &&
    process.env.AI_DAILY_LIMIT !== ""
    ? Math.floor(n)
    : 10;
};
