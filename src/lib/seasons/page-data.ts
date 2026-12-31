import "server-only";
import { getFeaturedPublicSeason } from "./public-queries";
import { toSeasonView, type SeasonView } from "./public-view";

export async function getFeaturedSeasonView(): Promise<SeasonView | null> {
  const season = await getFeaturedPublicSeason();
  return season ? toSeasonView(season) : null;
}

export function seasonLabel(view: SeasonView | null): string | null {
  if (!view) return null;
  return `${view.name}${view.edition ? ` · ${view.edition}` : ""}`;
}
