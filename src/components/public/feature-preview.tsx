import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function FeaturePreview({
  icon: Icon,
  badge = "Season phase",
  title,
  description,
  bullets,
  seasonName,
  primaryHref,
  primaryLabel,
  secondaryHref = "/rules",
  secondaryLabel = "Competition rules",
}: {
  icon: LucideIcon;
  badge?: string;
  title: string;
  description: string;
  bullets: string[];
  seasonName?: string | null;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="panel-strong relative overflow-hidden rounded-[2rem] p-6 sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 -right-16 size-80 rounded-full bg-brand/20 blur-[100px]" />
          <div className="bg-dots absolute inset-0 opacity-25 [mask-image:linear-gradient(120deg,black,transparent_60%)]" />
        </div>

        <div className="relative grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="brand">{badge}</Badge>
              {seasonName && (
                <span className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">
                  {seasonName}
                </span>
              )}
            </div>
            <div className="mt-5 flex items-start gap-4">
              <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl border border-volt/25 bg-volt/10 text-volt sm:flex">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="heading-display text-3xl font-bold text-ink sm:text-4xl">{title}</h2>
            </div>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{description}</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="brand">
                <Link href={primaryHref}>
                  {primaryLabel} <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href={secondaryHref}>{secondaryLabel}</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-night-950/55 p-5 sm:p-6">
            <p className="text-[0.66rem] font-semibold tracking-[0.18em] text-faint uppercase">
              What appears here
            </p>
            <ul className="mt-4 space-y-3">
              {bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-3 text-sm leading-relaxed text-ink/85">
                  <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-volt/15 text-volt">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
