import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ListChecks, Save, ShieldCheck, Sparkles } from "lucide-react";
import { getDb } from "@/db";
import { seasons } from "@/db/schema";
import { requirePermissionPage } from "@/lib/auth/session";
import { CreateSeasonForm } from "@/components/admin/create-season-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New season" };

const STEPS_PREVIEW = [
  { step: 1, title: "Identity", body: "Name, slug, edition, description and logo URLs." },
  { step: 2, title: "Games", body: "Enable games, capacity, fees, formats and qualification." },
  { step: 3, title: "Registration", body: "Open/close times, eligibility, terms and fields." },
  { step: 4, title: "Calendar", body: "Competition window, stage days, deadlines and timezone." },
  { step: 5, title: "Groups & fixtures", body: "Group count, distribution and daily match limits." },
  { step: 6, title: "Knockout", body: "Rounds, formats, third place and random draw." },
  { step: 7, title: "Results & disputes", body: "Evidence, auto-approval, walkovers, complaints." },
  { step: 8, title: "Overall championship", body: "Points scale, minimum games and tie-breakers." },
  { step: 9, title: "Branding", body: "Accent colour, banner, featured game, visibility." },
  { step: 10, title: "Admin & operations", body: "Organiser, support channels and manager assignments." },
  { step: 11, title: "Review & validate", body: "Full validation, warnings, Save draft / Ready / Publish." },
];

export default async function NewSeasonPage() {
  await requirePermissionPage("seasons.manage");

  let suggestedNumber = 1;
  let suggestedEdition = String(new Date().getFullYear() + 1);
  try {
    const db = await getDb();
    const existing = await db
      .select({ seasonNumber: seasons.seasonNumber, edition: seasons.edition })
      .from(seasons);
    if (existing.length > 0) {
      suggestedNumber = Math.max(...existing.map((s) => s.seasonNumber)) + 1;
    }
    const editions = existing
      .map((s) => Number.parseInt(s.edition ?? "", 10))
      .filter((n) => Number.isFinite(n));
    const now = new Date();
    const nextCalendarEdition = now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0);
    suggestedEdition = String(Math.max(nextCalendarEdition, ...editions, 0));
  } catch {
    /* fall back to computed defaults */
  }

  return (
    <div className="space-y-7">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/admin/seasons" className="transition-colors hover:text-ink">
          Seasons
        </Link>
        <ChevronRight className="size-3.5 text-faint" aria-hidden="true" />
        <span className="text-ink">New season</span>
      </nav>

      <div>
        <p className="eyebrow">Season Setup Wizard</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
          Create a new season
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Start with the season identity. We&apos;ll create the season in <strong className="text-ink">Setup</strong>{" "}
          status with CEL&apos;s default competition rules and open the 11-step wizard so you can
          review every detail before publishing.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div className="panel-strong rounded-3xl p-6 sm:p-7">
          <div className="mb-6 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-volt">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
              Season identity
            </h2>
          </div>
          <CreateSeasonForm suggestedNumber={suggestedNumber} suggestedEdition={suggestedEdition} />
        </div>

        <aside className="panel rounded-3xl p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              11-step setup wizard
            </h2>
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-[0.64rem] font-semibold tracking-[0.12em] text-muted uppercase">
              Progress saves
            </span>
          </div>
          <ol className="mt-5 space-y-1">
            {STEPS_PREVIEW.map((item) => (
              <li key={item.step} className="flex gap-3 rounded-xl px-2 py-2">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.03] text-[0.66rem] font-bold text-muted tabular-nums">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{item.title}</p>
                  <p className="text-xs leading-relaxed text-faint">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 grid gap-2.5 border-t border-line pt-5 text-xs text-muted">
            <p className="flex items-center gap-2">
              <Save className="size-3.5 text-volt" aria-hidden="true" /> Progress is saved at every step.
            </p>
            <p className="flex items-center gap-2">
              <ListChecks className="size-3.5 text-volt" aria-hidden="true" /> Validation blocks publishing until errors are resolved.
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-volt" aria-hidden="true" /> Every save and status change is audit-logged.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
