"use client";

import { motion } from "framer-motion";
import ButtonLink from "@/components/ButtonLink";

const ease = [0.22, 1, 0.36, 1] as const;

const steps = [
  { id: "01", title: "Client & package", text: "Enter client details and choose Gold, Diamond or Platinum." },
  { id: "02", title: "Floor plan", text: "Upload the 2D plan and mark each room with its real size." },
  { id: "03", title: "Place units", text: "Units for the package are placed to scale in every room." },
  { id: "04", title: "Quotation", text: "Review the price and send a branded PDF to the client." },
];

const packages = [
  { name: "Gold", price: "4.99", note: "Great choice for rentals or budget friendly starter homes.", color: "bg-tier-gold" },
  { name: "Diamond", price: "7.99", note: "Ideal option for families needing style, storage, lasting comfort.", color: "bg-tier-diamond" },
  { name: "Platinum", price: "11.99", note: "Best pick for luxury homes seeking top finishes, exclusivity.", color: "bg-tier-platinum" },
];

export default function StartScreen() {
  return (
    <>
      <section className="container mx-auto px-6 py-16 md:px-12 md:py-24">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
          className="max-w-3xl"
        >
          <span className="text-[10px] uppercase tracking-[0.2em] text-primary md:text-xs">
            Itivas Interiors · Quotation Studio
          </span>

          <h1 className="mt-5 font-display text-5xl leading-[0.95] text-primary md:text-7xl">
            From floor plan
            <br />
            to <span className="text-accent">quotation.</span>
          </h1>

          <p className="mt-6 max-w-lg text-sm font-light leading-relaxed text-primary/90 md:text-lg">
            Choose a package, place its units on your client&apos;s plan to
            scale, and send a clear, branded quotation in minutes.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <ButtonLink href="/quote">Start a new quote</ButtonLink>
            <ButtonLink href="/packages" variant="outline">
              View packages
            </ButtonLink>
          </div>
        </motion.div>
      </section>

      <section className="bg-copperfield-50">
        <div className="container mx-auto px-6 py-16 md:px-12 md:py-24">
          <span className="text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
            Packages
          </span>
          <h2 className="mt-5 font-display text-3xl leading-[0.95] tracking-wide text-primary md:text-4xl">
            Three packages,
            <span className="text-accent"> one clear choice.</span>
          </h2>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {packages.map((p, i) => (
              <motion.div
                key={p.name}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.7, delay: i * 0.08, ease }}
                className="rounded-2xl border border-primary/15 bg-white p-8 shadow-xl"
              >
                <span
                  className={`inline-block rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white ${p.color}`}
                >
                  {p.name}
                </span>
                <p className="mt-6 text-5xl font-light text-primary">
                  ₹{p.price}
                  <span className="ml-2 font-sans text-base font-light text-primary/70">
                    Lakhs
                  </span>
                </p>
                <p className="mt-1 text-xs uppercase tracking-[0.2em] text-primary/60">
                  For 3 BHK
                </p>
                <p className="mt-5 text-sm font-light leading-relaxed text-primary/75">
                  {p.note}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-16 md:px-12 md:py-24">
        <span className="text-[10px] uppercase tracking-[0.2em] text-accent md:text-xs">
          How it works
        </span>
        <h2 className="mt-5 font-display text-3xl leading-[0.95] tracking-wide text-primary md:text-4xl">
          Four steps,
          <span className="text-accent"> one quotation.</span>
        </h2>

        <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, delay: i * 0.08, ease }}
              className="border-b border-primary/15 py-7 md:px-6"
            >
              <span className="text-sm tracking-[0.3em] text-accent">{s.id}</span>
              <h3 className="mt-3 text-xl font-light text-primary md:text-2xl">
                {s.title}
              </h3>
              <p className="mt-2 max-w-xs text-sm font-light leading-relaxed text-primary/65">
                {s.text}
              </p>
            </motion.div>
          ))}
        </div>
      </section>
    </>
  );
}
