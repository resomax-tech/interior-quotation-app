import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SettingsAdmin from "@/components/SettingsAdmin";
import UserBadge from "@/components/UserBadge";
import { getUser } from "@/lib/session";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Settings · Interior Quotation App",
};
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getUser();
  if (!user || user.role !== "admin") redirect("/");
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <Logo className="h-12 w-auto" />
        <UserBadge />
      </div>
      <Link href="/" className="text-sm text-brand underline">
        ← Back to clients
      </Link>
      <h1 className="mb-1 mt-2 text-3xl font-semibold text-navy">Settings</h1>
      <p className="mb-5 text-grey">
        The prices, GST and terms that new quotations start with.
      </p>
      <SettingsAdmin />
    </main>
  );
}
