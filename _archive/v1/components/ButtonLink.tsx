import Link from "next/link";
import { LuArrowUpRight } from "react-icons/lu";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "solid" | "outline";
};

/** Itivas button: a copper (or navy) fill slides in from the left on hover. */
export default function ButtonLink({ href, children, variant = "solid" }: Props) {
  const isSolid = variant === "solid";

  return (
    <Link
      href={href}
      className={`group relative inline-flex w-fit overflow-hidden rounded-md px-5 py-3 text-sm font-medium uppercase ${
        isSolid
          ? "bg-primary text-white"
          : "border border-primary text-primary"
      }`}
    >
      <span
        className={`absolute inset-0 origin-left scale-x-0 transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:scale-x-100 ${
          isSolid ? "bg-accent" : "bg-primary"
        }`}
      />
      <span className="relative z-10 flex items-center gap-2 transition-colors duration-500 group-hover:text-white">
        {children}
        {isSolid && (
          <LuArrowUpRight className="transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        )}
      </span>
    </Link>
  );
}
