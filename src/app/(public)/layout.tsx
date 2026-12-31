import type { CSSProperties } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import {
  getFeaturedPublicSeason,
  isRegistrationOpen,
} from "@/lib/seasons/public-queries";

// The public chrome (accent colour, announcement banner, registration CTA)
// depends on the current season in the database, so every public route renders
// on demand instead of being frozen at build time.
export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const season = await getFeaturedPublicSeason();
  const accent = season?.accentColor ?? "#3d7bff";
  const registrationOpen = isRegistrationOpen(season);
  const seasonLabel = season
    ? `${season.name}${season.edition ? ` · ${season.edition}` : ""}`
    : null;

  return (
    <div
      style={{ "--accent": accent } as CSSProperties}
      className="flex min-h-dvh flex-col"
    >
      <SiteHeader
        seasonSlug={season?.slug ?? null}
        registrationOpen={registrationOpen}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter seasonName={seasonLabel} />
      <MobileNav
        registrationOpen={registrationOpen}
        seasonSlug={season?.slug ?? null}
      />
    </div>
  );
}
