import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { FeaturePreview } from "@/components/public/feature-preview";

export const metadata: Metadata = {
  title: "My Fixtures",
  description: "Players can look up their next opponents, submission status and deadlines with their CEL player ID.",
};

export default function MyFixturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Player portal"
        title={
          <>
            Your next match.
            <br />
            <span className="text-gradient-volt">One lookup away.</span>
          </>
        }
        description="Once fixtures are live, verified players can look up their next opponent, deadline and result status using their CEL player ID."
      />

      <FeaturePreview
        icon={UserRound}
        badge="Season phase"
        title="Player lookup opens with the first fixture release"
        description="Player access uses a secure player ID issued after payment verification — no password needed. Your opponents, deadlines and submission status will appear here."
        bullets={[
          "Upcoming fixtures with opponent and game",
          "Daily submission deadline and evidence status",
          "Group table position and qualification status",
          "Knockout bracket path when you advance",
        ]}
        primaryHref="/register"
        primaryLabel="How to register"
        secondaryHref="/schedule"
        secondaryLabel="View schedule"
      />
    </>
  );
}
