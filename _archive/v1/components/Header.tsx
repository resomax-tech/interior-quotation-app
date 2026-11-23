import Image from "next/image";
import Link from "next/link";
import ButtonLink from "@/components/ButtonLink";

export default function Header() {
  return (
    <header className="w-full bg-wood">
      <div className="container mx-auto px-6 md:px-12">
        <div className="flex h-20 items-center justify-between">
          <Link href="/" className="flex items-center gap-4">
            <Image
              src="/logo.png"
              alt="Itivas Interiors"
              width={2000}
              height={540}
              priority
              className="h-12 w-auto"
            />
            <span className="hidden border-l border-primary/20 pl-4 text-[10px] uppercase tracking-[0.2em] text-primary/70 sm:block md:text-xs">
              Quotation Studio
            </span>
          </Link>

          <div className="flex items-center gap-6">
            <Link
              href="/packages"
              className="hidden text-sm uppercase tracking-wide text-primary hover:text-accent sm:block"
            >
              Packages
            </Link>
            <ButtonLink href="/quote">New quote</ButtonLink>
          </div>
        </div>
        <div className="h-px w-full border-t-[0.5px] border-primary/20" />
      </div>
    </header>
  );
}
