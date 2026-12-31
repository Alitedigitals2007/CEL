"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { createSeasonAction } from "@/app/admin/actions";
import { createSeasonSchema } from "@/lib/validation/season-setup";
import { FormField, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type CreateSeasonFormInput = z.input<typeof createSeasonSchema>;
type CreateSeasonFormOutput = z.output<typeof createSeasonSchema>;

export function CreateSeasonForm({
  suggestedNumber,
  suggestedEdition,
}: {
  suggestedNumber: number;
  suggestedEdition: string;
}) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateSeasonFormInput, unknown, CreateSeasonFormOutput>({
    resolver: zodResolver(createSeasonSchema),
    defaultValues: {
      name: `CEL Season ${suggestedNumber}`,
      seasonNumber: suggestedNumber,
      edition: suggestedEdition,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await createSeasonAction(values);
    if (!result.ok) {
      setServerError(result.error);
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          if (field === "name" || field === "seasonNumber" || field === "edition") {
            setError(field, { type: "server", message });
          }
        }
      }
      return;
    }
    toast.success("Season draft created — defaults applied", {
      description: "4 games, 30 slots each, ₦500 entry, 4 groups · single round-robin.",
    });
    router.push(`/admin/seasons/${result.data.id}/setup`);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {serverError}
        </div>
      )}

      <FormField
        label="Season name"
        htmlFor="name"
        error={errors.name?.message}
        hint="Shown across the public site, e.g. “CEL Season 2”."
        required
      >
        <Input
          id="name"
          placeholder="CEL Season 2"
          autoFocus
          aria-invalid={Boolean(errors.name) || undefined}
          {...register("name")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Season number"
          htmlFor="seasonNumber"
          error={errors.seasonNumber?.message}
          hint="Must be unique across all seasons."
          required
        >
          <Input
            id="seasonNumber"
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            aria-invalid={Boolean(errors.seasonNumber) || undefined}
            {...register("seasonNumber", { valueAsNumber: true })}
          />
        </FormField>
        <FormField
          label="Edition"
          htmlFor="edition"
          error={errors.edition?.message}
          hint="Label shown beside the season name, e.g. 2027."
          required
        >
          <Input
            id="edition"
            placeholder="2027"
            aria-invalid={Boolean(errors.edition) || undefined}
            {...register("edition")}
          />
        </FormField>
      </div>

      <div className="rounded-2xl border border-volt/20 bg-volt/[0.04] p-4">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-volt uppercase">
          <Sparkles className="size-3.5" aria-hidden="true" /> Sensible defaults applied
        </p>
        <ul className="mt-3 grid gap-2 text-xs leading-relaxed text-muted sm:grid-cols-2">
          <li>• 4 games: eFootball, DLS, CODM, Free Fire</li>
          <li>• 30 player capacity each · ₦500 entry fee</li>
          <li>• 4 groups · single round-robin</li>
          <li>• Max 5 matches per player per day (all games)</li>
          <li>• 20-day group stage + 10-day knockout</li>
          <li>• Daily release 8:00 PM · deadline 10:00 PM (WAT)</li>
          <li>• Evidence compulsory · auto-approve 10:00 PM</li>
          <li>• Overall Champion needs 2+ games</li>
        </ul>
        <p className="mt-3 text-xs text-faint">
          Every default can be tuned in the Season Setup Wizard before the season is published.
        </p>
      </div>

      <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
        {isSubmitting ? "Creating season…" : "Create draft & open setup"}
        {!isSubmitting && <ArrowRight aria-hidden="true" />}
      </Button>
    </form>
  );
}
