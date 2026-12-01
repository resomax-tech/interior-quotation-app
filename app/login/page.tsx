import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";
import { auth, signIn } from "@/auth";
import { authConfigured, localOpenMode } from "@/lib/auth-config";
import { logoSrc } from "@/lib/company";
import { PASSWORD_MAX } from "@/lib/password-rules";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Sign in · Interior Quotation App",
};

const MESSAGES: Record<string, string> = {
  CredentialsSignin: "Wrong email or password.",
  locked: "Too many wrong tries. Wait 15 minutes, then try again.",
  Configuration:
    "Sign-in is not set up correctly on this server. Please tell the admin.",
};

/** Only paths inside this app are allowed after sign-in, never another website. */
const safeFrom = (from?: string) =>
  from && from.startsWith("/") && !from.startsWith("//") ? from : "/";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; from?: string }>;
}) {
  const { error, from } = await searchParams;
  const target = safeFrom(from);
  const ready = authConfigured();
  // the company logo and name come from the Settings page
  const settings = await getSettings().catch(() => null);
  const brand = settings?.company.brand ?? "";
  if (ready && (await auth())?.user) redirect(target);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc(settings?.logoUrl ?? "")}
        alt={brand || "Company logo"}
        className="mb-8 h-14 w-auto max-w-full self-start"
      />
      <h1 className="text-3xl font-semibold text-navy">Sign in</h1>
      <p className="mt-2 text-grey">
        Use your email and password. Only {brand ? `${brand} ` : ""}staff can
        get in.
      </p>

      {error && (
        <p className="mt-5 rounded-lg bg-[#fff4e5] p-3 text-sm">
          {MESSAGES[error] ?? "Sign-in did not work. Please try again."}
        </p>
      )}

      {ready ? (
        <form
          className="mt-6 space-y-3"
          action={async (form: FormData) => {
            "use server";
            try {
              await signIn("credentials", {
                email: String(form.get("email") ?? ""),
                password: String(form.get("password") ?? ""),
                redirectTo: target,
              });
            } catch (e) {
              // a successful sign-in also "throws", to move to the next page: only sign-in errors are handled here
              if (!(e instanceof AuthError)) throw e;
              const why =
                e instanceof CredentialsSignin
                  ? e.code === "locked"
                    ? "locked"
                    : "CredentialsSignin"
                  : "Failed";
              redirect(`/login?error=${why}&from=${encodeURIComponent(target)}`);
            }
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-grey">Email</span>
            <input
              className="field"
              type="email"
              name="email"
              autoComplete="username"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-grey">Password</span>
            <input
              className="field"
              type="password"
              name="password"
              autoComplete="current-password"
              maxLength={PASSWORD_MAX}
              required
            />
          </label>
          <button className="btn btn-primary w-full" type="submit">
            Sign in
          </button>
          <details className="text-sm text-grey">
            <summary className="cursor-pointer font-semibold text-brand">
              Forgot your password?
            </summary>
            <ul className="mt-2 list-disc space-y-1.5 rounded-lg bg-[#eef3fb] py-3 pl-8 pr-3">
              <li>
                <b>Staff:</b> ask your admin for a new password. They set it on
                the Staff page and send it to you. After signing in, open the
                account button (top right) and choose Change password.
              </li>
              <li>
                <b>Admin:</b> ask another admin to do the same. If you are the
                only admin, contact the person who manages this app&apos;s
                hosting.
              </li>
              <li>
                <b>Too many wrong tries?</b> Wait 15 minutes, then try again.
              </li>
            </ul>
          </details>
        </form>
      ) : (
        <div className="mt-6 rounded-lg bg-[#eef3fb] p-4 text-sm">
          {localOpenMode() ? (
            <>
              Login is not set up on this machine, so the app is open for
              development.{" "}
              <Link href="/" className="font-semibold text-brand underline">
                Continue
              </Link>
            </>
          ) : (
            "Login is not set up on this server yet. The administrator needs to add the login settings."
          )}
        </div>
      )}
    </main>
  );
}
