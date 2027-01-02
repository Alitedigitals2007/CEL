import { readEvidenceFile } from "@/lib/storage/evidence";
import { getSessionAdmin } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { getPlayerPortalParticipantId } from "@/lib/auth/player-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) return new Response("Not found", { status: 404 });

  const admin = await getSessionAdmin();
  const adminAllowed = admin ? hasPermission(admin, "evidence.view") : false;
  const participantId = adminAllowed ? null : await getPlayerPortalParticipantId();

  if (!adminAllowed && !participantId) {
    return new Response("Forbidden", { status: 403 });
  }

  const result = await readEvidenceFile(id);
  if (!result.ok) {
    return new Response(result.error, { status: 404 });
  }

  if (!adminAllowed && result.record.uploadedByParticipantId !== participantId) {
    return new Response("Forbidden", { status: 403 });
  }

  const safeName = result.record.fileName.replace(/["\\\r\n]/g, "_");
  return new Response(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": result.record.mimeType,
      "Content-Length": String(result.bytes.length),
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
