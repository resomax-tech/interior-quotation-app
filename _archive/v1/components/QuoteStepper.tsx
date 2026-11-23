import Link from "next/link";

/** `href` is null for steps that are not built yet. */
const steps: { label: string; href: string | null }[] = [
  { label: "Client & package", href: "/quote" },
  { label: "Floor plan", href: "/quote/plan" },
  { label: "Rooms", href: "/quote/rooms" },
  { label: "Place units", href: "/quote/place" },
  { label: "Quotation", href: null },
];

export default function QuoteStepper({ current = 0 }: { current?: number }) {
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-2">
      {steps.map(({ label, href }, i) => {
        const active = i === current;
        const circle = (
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] ${
              active ? "border-primary bg-primary text-white" : "border-current"
            }`}
          >
            {i + 1}
          </span>
        );
        const cls = `flex items-center gap-2 text-xs uppercase tracking-[0.15em] ${
          active ? "text-primary" : href ? "text-primary/60 hover:text-accent" : "text-primary/30"
        }`;

        return (
          <li key={label}>
            {href && !active ? (
              <Link href={href} className={cls}>
                {circle}
                {label}
              </Link>
            ) : (
              <span className={cls} aria-current={active ? "step" : undefined}>
                {circle}
                {label}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
