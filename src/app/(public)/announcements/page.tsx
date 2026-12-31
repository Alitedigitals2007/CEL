import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { EmptyState } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Announcements",
  description: "Official CEL announcements — registration windows, fixture notices, rule updates and season news.",
};

export default async function AnnouncementsPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const banner = view?.config.branding.announcementBanner;

  return (
    <>
      <PageHero
        eyebrow="League notices"
        title={
          <>
            Official
            <br />
            <span className="text-gradient-brand">announcements.</span>
          </>
        }
        description="Registration windows, fixture notices, rule clarifications and season milestones — published by the CEL organising team."
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {banner && (
          <div className="panel mb-6 flex items-start gap-4 rounded-2xl border-volt/25 bg-volt/[0.05] p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-volt/15 text-volt">
              <Megaphone className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[0.64rem] font-semibold tracking-[0.16em] text-volt uppercase">
                Pinned · {label ?? "Current season"}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink/90">{banner}</p>
            </div>
          </div>
        )}

        <EmptyState
          icon={<Megaphone className="size-5" aria-hidden="true" />}
          title="No announcements published yet"
          description="When the organising team publishes notices for the current season, they will appear here in chronological order."
          action={
            <Button asChild variant="secondary">
              <Link href={view ? `/seasons/${view.slug}` : "/seasons"}>
                {view ? "Visit the season hub" : "Browse seasons"}
              </Link>
            </Button>
          }
        />
      </section>
    </>
  );
}
