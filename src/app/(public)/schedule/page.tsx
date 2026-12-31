import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Schedule & Fixtures",
  description:
    "Official CEL fixtures, daily release times and match deadlines. Fixtures are released every evening at 8:00 PM WAT.",
};

export default async function SchedulePage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const release = view?.config.calendar.dailyFixtureReleaseTime ?? "20:00";
  const deadline = view?.config.calendar.dailyMatchDeadline ?? "22:00";

  return (
    <>
      <PageHero
        eyebrow="Schedule"
        title={
          <>
            Fixtures drop every evening.
            <br />
            <span className="text-gradient-volt">Matches close at {deadline}.</span>
          </>
        }
        description={
          view
            ? `The official fixture list for ${label}. Each day's matches are released at ${release} WAT and must be played and evidenced before ${deadline} WAT.`
            : "Once a season is live, every fixture appears here by game, group and matchday."
        }
      />

      <FeaturePreview
        icon={CalendarDays}
        badge="Fixtures not yet released"
        title="The schedule appears when competition begins"
        description="Groups are drawn and fixtures are generated after registration closes and payment is confirmed. The backend validates rest days, daily match limits and venue-free online play before publishing any fixture."
        bullets={[
          "Fixtures grouped by game, group and matchday",
          "Daily release at " + release + " WAT with a " + deadline + " WAT deadline",
          "Each player plays at most 5 matches per day across all games",
          "Postponements and reschedules only through an audited admin action",
        ]}
        seasonName={label}
        primaryHref={view ? `/seasons/${view.slug}` : "/seasons"}
        primaryLabel={view ? "Open the season hub" : "Browse seasons"}
      />

      {view && (
        <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
          <div className="panel grid gap-4 rounded-2xl p-6 sm:grid-cols-3">
            <div>
              <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Group stage</p>
              <p className="font-display mt-1 text-xl font-semibold text-ink">
                {view.config.calendar.groupStageDays} days
              </p>
              <p className="mt-1 text-xs text-muted">
                From {formatDateTime(view.startsAt)} WAT
              </p>
            </div>
            <div>
              <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Knockout stage</p>
              <p className="font-display mt-1 text-xl font-semibold text-ink">
                {view.config.calendar.knockoutStageDays} days
              </p>
              <p className="mt-1 text-xs text-muted">Single elimination with random draw</p>
            </div>
            <div>
              <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-faint uppercase">Season ends</p>
              <p className="font-display mt-1 text-xl font-semibold text-ink">
                {formatDateTime(view.endsAt)} WAT
              </p>
              <p className="mt-1 text-xs text-muted">All results locked after completion</p>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
