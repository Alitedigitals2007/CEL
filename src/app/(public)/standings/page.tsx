import type { Metadata } from "next";
import { ListOrdered } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Group Standings",
  description: "Group tables for every game in the current CEL season, calculated server-side from official results.",
};

export default async function StandingsPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);

  return (
    <>
      <PageHero
        eyebrow="Standings"
        title={
          <>
            Four groups per game.
            <br />
            <span className="text-gradient-volt">Top finishers advance.</span>
          </>
        }
        description="Group tables are calculated by the backend from official results only — wins, draws, losses, score difference and points, with head-to-head tie-breakers."
      />

      <FeaturePreview
        icon={ListOrdered}
        badge="Groups not yet drawn"
        title="Standings appear once the group stage begins"
        description="After registration closes, confirmed and paid participants are drawn randomly into groups for each game. The draw is persisted server-side and cannot be manually reshuffled."
        bullets={[
          "Played, won, drawn, lost, score difference and points",
          "Position highlights for qualification and elimination",
          "Head-to-head tie-breakers applied automatically",
          "Points deductions from disciplinary actions shown transparently",
        ]}
        seasonName={label}
        primaryHref={view ? `/seasons/${view.slug}` : "/seasons"}
        primaryLabel={view ? "Open the season hub" : "Browse seasons"}
      />
    </>
  );
}
