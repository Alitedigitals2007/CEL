import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";
import { getFeaturedSeasonView, seasonLabel } from "@/lib/seasons/page-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Results",
  description:
    "Official, approved CEL match results. Pending and disputed results are never shown publicly.",
};

export default async function ResultsPage() {
  const view = await getFeaturedSeasonView();
  const label = seasonLabel(view);
  const autoApprove = view?.config.results.autoApprovalTime ?? "22:00";

  return (
    <>
      <PageHero
        eyebrow="Results"
        title={
          <>
            Only official results.
            <br />
            <span className="text-gradient-brand">Nothing pending.</span>
          </>
        }
        description="Submitted scores stay private until they are approved — automatically at the deadline if there is no complaint, or by a Results Manager after review."
      />

      <FeaturePreview
        icon={ListChecks}
        badge="No official results yet"
        title="Results appear once the first matches are approved"
        description={`After each match, the winner uploads the score with screenshot evidence. The result auto-approves at ${autoApprove} WAT unless the opponent raises a complaint before the deadline.`}
        bullets={[
          "Official scores with game, group, matchday and evidence status",
          "Auto-approval at " + autoApprove + " WAT when no complaint is filed",
          "Disputed matches resolved by the Results Manager with an audit trail",
          "Walkovers and administrative draws clearly labelled",
        ]}
        seasonName={label}
        primaryHref={view ? `/seasons/${view.slug}` : "/seasons"}
        primaryLabel={view ? "Open the season hub" : "Browse seasons"}
      />
    </>
  );
}
