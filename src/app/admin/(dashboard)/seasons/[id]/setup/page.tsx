import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ChevronRight } from "lucide-react";
import { getDb } from "@/db";
import { admins } from "@/db/schema";
import { requireAdminPage } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import {
  computeReviewFromBundle,
  loadSeasonBundle,
} from "@/lib/seasons/setup-service";
import { buildWizardState } from "@/lib/seasons/setup-mapping";
import { SeasonWizard, type AdminOption } from "@/components/admin/wizard/season-wizard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Season setup" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SeasonSetupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const bundle = await loadSeasonBundle(id);
  if (!bundle) notFound();

  const review = computeReviewFromBundle(bundle);
  const initialState = buildWizardState({
    season: bundle.season,
    games: bundle.games,
    config: bundle.config,
    progress: bundle.progress,
  });

  let adminOptions: AdminOption[] = [];
  try {
    const db = await getDb();
    adminOptions = await db
      .select({ id: admins.id, name: admins.name, email: admins.email })
      .from(admins)
      .where(eq(admins.isActive, true))
      .orderBy(asc(admins.name));
  } catch {
    adminOptions = [];
  }

  const canManage = hasPermission(admin, "seasons.manage");
  const canPublish = hasPermission(admin, "seasons.publish");

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link href="/admin/seasons" className="transition-colors hover:text-ink">
          Seasons
        </Link>
        <ChevronRight className="size-3.5 text-faint" aria-hidden="true" />
        <span className="truncate text-ink">{bundle.season.name}</span>
        <ChevronRight className="size-3.5 text-faint" aria-hidden="true" />
        <span className="text-faint">Setup wizard</span>
      </nav>

      <SeasonWizard
        key={`${bundle.season.id}:${bundle.season.status}:${bundle.season.updatedAt.getTime()}`}
        initialState={initialState}
        initialReview={review}
        canManage={canManage}
        canPublish={canPublish}
        adminOptions={adminOptions}
      />
    </div>
  );
}
