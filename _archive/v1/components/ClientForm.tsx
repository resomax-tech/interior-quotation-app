"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Field, { inputClass } from "@/components/Field";
import { quoteActions, type QuoteState } from "@/lib/quoteStore";
import { FLAT_TYPES, clientSchema, type ClientForm as ClientValues } from "@/lib/types";

/** Client details. Every valid or invalid change is saved as a draft on this device. */
export default function ClientForm({ quote }: { quote: QuoteState }) {
  const {
    register,
    control,
    formState: { errors },
  } = useForm<ClientValues>({
    resolver: zodResolver(clientSchema),
    mode: "onChange",
    defaultValues: quote.client,
  });

  const values = useWatch({ control });

  useEffect(() => {
    const next = { ...quote.client, ...values } as ClientValues;
    // Only save when something actually changed (not on first load).
    if (JSON.stringify(next) !== JSON.stringify(quote.client)) {
      quoteActions.setClient(next);
    }
  }, [values, quote.client]);

  return (
    <form className="space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
      <Field label="Client name" required error={errors.name?.message}>
        <input
          {...register("name")}
          className={inputClass}
          placeholder="e.g. Ravi Kumar"
          autoComplete="off"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Mobile" required error={errors.phone?.message}>
          <input
            {...register("phone")}
            className={inputClass}
            placeholder="98765 43210"
            inputMode="tel"
            autoComplete="off"
          />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <input
            {...register("email")}
            className={inputClass}
            placeholder="name@example.com"
            inputMode="email"
            autoComplete="off"
          />
        </Field>
      </div>

      <Field label="Project / flat" error={errors.project?.message}>
        <input
          {...register("project")}
          className={inputClass}
          placeholder="e.g. Block B, Flat 304"
          autoComplete="off"
        />
      </Field>

      <Field label="Site address" error={errors.address?.message}>
        <input
          {...register("address")}
          className={inputClass}
          placeholder="Street, area, city"
          autoComplete="off"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Flat type" required error={errors.flatType?.message}>
          <select {...register("flatType")} className={inputClass}>
            {FLAT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Area (sq ft)" error={errors.area?.message}>
          <input
            {...register("area")}
            className={inputClass}
            placeholder="e.g. 1455"
            inputMode="numeric"
            autoComplete="off"
          />
        </Field>
      </div>
    </form>
  );
}
