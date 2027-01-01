import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listSeasonAnnouncements } from "@/lib/admin/admin-service";
import { getRegistrationSeasonOptions } from "@/lib/registration/admin-service";
import {
  AnnouncementRowActions,
  CreateAnnouncementForm,
} from "@/components/admin/admin-announcement-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Announcements" };

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ seasonId?: string }>;
}) {
  await requirePermissionPage("announcements.manage");
  const { seasonId } = await searchParams;
  const seasons = await getRegistrationSeasonOptions();
  const selectedSeasonId =
    seasonId && seasons.some((s) => s.id === seasonId) ? seasonId : seasons[0]?.id;
  const announcements = selectedSeasonId
    ? await listSeasonAnnouncements(selectedSeasonId)
    : [];

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Content</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Announcements</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Season announcements appear on the public announcements page when published.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {seasons.map((season) => (
          <Link
            key={season.id}
            href={`/admin/announcements?seasonId=${season.id}`}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              selectedSeasonId === season.id
                ? "border-volt/40 bg-volt/10 text-volt"
                : "border-line bg-white/[0.03] text-muted hover:border-white/20 hover:text-ink"
            }`}
          >
            {season.name}
          </Link>
        ))}
      </div>

      {announcements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="size-5" aria-hidden="true" />}
          title="No announcements yet"
          description="Create the first announcement for the selected season."
        />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Title</Th>
                <Th>Audience</Th>
                <Th>Status</Th>
                <Th>Pinned</Th>
                <Th>Created</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {announcements.map((announcement) => (
                <tr key={announcement.id} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <p className="truncate text-sm font-medium text-ink">{announcement.title}</p>
                    <p className="truncate text-xs text-faint">{announcement.adminName ?? "—"}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">{announcement.audience}</Td>
                  <Td>
                    <Badge variant={announcement.isPublished ? "success" : "warning"} size="sm">
                      {announcement.isPublished ? "Published" : "Draft"}
                    </Badge>
                  </Td>
                  <Td>{announcement.isPinned ? "Yes" : "No"}</Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {formatDateTime(announcement.createdAt)}
                  </Td>
                  <Td className="text-right">
                    <AnnouncementRowActions
                      announcementId={announcement.id}
                      title={announcement.title}
                      isPublished={announcement.isPublished}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}

      {selectedSeasonId && <CreateAnnouncementForm seasonId={selectedSeasonId} />}
    </div>
  );
}
