import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { authConfigured, localOpenMode } from "@/lib/auth-config";
import { logoSrc } from "@/lib/company";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Sign in · Interior Quotation App",
};

const MESSAGES: Record<string, string> = {
  AccessDenied:
    "That Google account is not on the staff list. Ask the admin to add your email, then try again.",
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
        Use your Google account. Only {brand ? `${brand} ` : ""}staff can get
        in.
      </p>

      {error && (
        <p className="mt-5 rounded-lg bg-[#fff4e5] p-3 text-sm">
          {MESSAGES[error] ?? "Sign-in did not work. Please try again."}
        </p>
      )}

      {ready ? (
        <form
          className="mt-6"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: target });
          }}
        >
          <button className="btn btn-primary w-full" type="submit">
            Sign in with Google
          </button>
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
