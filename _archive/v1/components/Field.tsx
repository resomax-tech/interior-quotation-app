type Props = {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
};

export const inputClass =
  "w-full rounded-md border border-primary/20 bg-white px-3 py-2.5 text-sm text-primary placeholder:text-primary/35 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

/** Label + input wrapper with an error message. */
export default function Field({ label, error, required, children }: Props) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-[0.15em] text-primary/70">
        {label}
        {required && <span className="text-accent"> *</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}
