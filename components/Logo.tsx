"use client";

import { useSettingsLoaded } from "@/lib/store";
import { logoSrc } from "@/lib/company";
import { appDefaults } from "@/lib/samples";

/** The company logo: the one set on the Settings page (an uploaded picture or a web link), otherwise the built-in one. */
export default function Logo({
  className = "h-12 w-auto",
}: {
  className?: string;
}) {
  useSettingsLoaded(); // draws again when the saved logo arrives
  if (appDefaults.logoUrl === "none") return null; // the admin removed the logo
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoSrc(appDefaults.logoUrl)}
      alt={appDefaults.company.brand}
      className={className}
    />
  );
}
