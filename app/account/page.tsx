import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import Logo from "@/components/Logo";
import UserBadge from "@/components/UserBadge";
import { authConfigured } from "@/lib/auth-config";
import { callerAddress, checkLogin } from "@/lib/login";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  passwordProblem,
} from "@/lib/password-rules";
import { getUser } from "@/lib/session";
import { setPassword } from "@/lib/users";

export const metadata: Metadata = {
  title: "Password · Interior Quotation App",
};
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  wrong: "The current password is not right.",
  locked: "Too many wrong tries. Wait 15 minutes, then try again.",
  weak: `Choose a stronger new password: at least ${PASSWORD_MIN} characters, not just a few repeated.`,
  match: "The two new passwords are not the same.",
  same: "The new password must be different from the current one.",
};

/** Changes the signed-in person's own password. Everything is checked here again: a form can be sent without this page. */
async function changePassword(form: FormData) {
  "use server";
  const me = await getUser();
  if (!me || !authConfigured()) redirect("/login");
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const again = String(form.get("again") ?? "");
  if (passwordProblem(next)) redirect("/account?error=weak");
  if (next !== again) redirect("/account?error=match");
  if (next === current) redirect("/account?error=same");
  const r = await checkLogin(me.email, current, callerAddress(await headers()));
  if (!r.ok) redirect(`/account?error=${r.reason}`);
  await setPassword(me.id, next);
  // sign in again with the new password, because the old sessions end
  try {
    await signIn("credentials", {
      email: me.email,
      password: next,
      redirectTo: "/account?done=1",
    });
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    redirect("/login");
  }
}

const FIELDS = [
  ["current", "Current password", "current-password", 1],
  ["next", `New password (at least ${PASSWORD_MIN} characters)`, "new-password", PASSWORD_MIN],
  ["again", "New password again", "new-password", PASSWORD_MIN],
] as const;

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?from=/account");
  const { error, done } = await searchParams;
  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <Logo className="h-12 w-auto" />
        <UserBadge />
      </div>
      <Link href="/" className="text-sm text-brand underline">
        ← Back to clients
      </Link>
      <h1 className="mb-1 mt-2 text-3xl font-semibold text-navy">
        Change password
      </h1>
      <p className="mb-5 text-grey">{user.email}</p>

      {done && (
        <p role="status" className="mb-4 rounded-lg bg-[#eaf6ec] p-3 text-sm">
          Your password has been changed.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-[#fff4e5] p-3 text-sm">
          {MESSAGES[error] ?? "That did not work."}
        </p>
      )}

      {authConfigured() ? (
        <form action={changePassword} className="space-y-3">
          {FIELDS.map(([name, label, autoComplete, min]) => (
            <label key={name} className="block text-sm">
              <span className="mb-1 block text-grey">{label}</span>
              <input
                className="field"
                type="password"
                name={name}
                autoComplete={autoComplete}
                minLength={min}
                maxLength={PASSWORD_MAX}
                required
              />
            </label>
          ))}
          <button className="btn btn-primary w-full" type="submit">
            Change password
          </button>
        </form>
      ) : (
        <p className="rounded-lg bg-[#eef3fb] p-4 text-sm">
          Login is not set up on this machine, so there is no password to change.
        </p>
      )}
    </main>
  );
}
