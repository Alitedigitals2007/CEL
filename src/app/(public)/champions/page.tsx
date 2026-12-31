import type { Metadata } from "next";
import { Crown } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Champions",
  description: "CEL game champions, finalists and the Overall Champion — the permanent record of every season.",
};

export default async function ChampionsPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);

  return (
    <>
      <PageHero
        eyebrow="Hall of champions"
        title={
          <>
            Champions are recorded.
            <br />
            <span className="text-gradient-volt">Legends stay.</span>
          </>
        }
        description="Each season crowns a champion in every game, plus the Overall Champion with the highest average championship score across at least two games."
      />

      <FeaturePreview
        icon={Crown}
        badge="No champions crowned yet"
        title="The first names land here after the finals"
        description="Champions are only recorded once the Results Manager confirms the final result and the season is completed. Archived seasons keep their champions forever."
        bullets={[
          "Game champions, runners-up and third place for every title",
          "Overall Champion and overall podium based on the championship formula",
          "Complete championship point breakdown per player per game",
          "Season archive links to full brackets and official results",
        ]}
        seasonName={label}
        primaryHref={view ? `/seasons/${view.slug}` : "/seasons"}
        primaryLabel={view ? "Open the season hub" : "Browse seasons"}
      />
    </>
  );
}
