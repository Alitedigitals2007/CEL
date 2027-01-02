import "server-only";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { fileUploadRecords } from "@/db/schema/system";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

const MIME_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

function maxEvidenceBytes(): number {
  const mb = Number(process.env.EVIDENCE_MAX_MB ?? 8);
  return (Number.isFinite(mb) && mb > 0 ? mb : 8) * 1024 * 1024;
}

export interface StoredEvidenceFile {
  fileRecordId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StoreEvidenceInput {
  file: File;
  seasonId: string;
  participantId?: string | null;
  adminId?: string | null;
}

function normalizeMime(file: File): string | null {
  const declared = (file.type || "").toLowerCase();
  if (ALLOWED_MIME_TYPES.has(declared)) return declared;
  if (declared) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[ext] ?? null;
}

/** Validate and store evidence bytes directly in Neon (PostgreSQL). */
export async function storeEvidenceFile(
  input: StoreEvidenceInput,
): Promise<{ ok: true; data: StoredEvidenceFile } | { ok: false; error: string }> {
  const { file } = input;
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return { ok: false, error: "Select a screenshot or PDF to upload." };
  }
  const maxBytes = maxEvidenceBytes();
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `Each evidence file must be ${Math.round(maxBytes / (1024 * 1024))}MB or smaller.`,
    };
  }
  const mimeType = normalizeMime(file);
  if (!mimeType) {
    return { ok: false, error: "Evidence must be a PNG, JPG, WEBP, GIF or PDF file." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = EXTENSION_BY_MIME[mimeType] ?? "bin";
  const safeName = (file.name || `evidence.${ext}`).replace(/[^\w.\-\s]/g, "_").slice(0, 180);

  const db = await getDb();
  const [record] = await db
    .insert(fileUploadRecords)
    .values({
      seasonId: input.seasonId,
      key: randomUUID(),
      bucket: "neon",
      fileName: safeName || `evidence.${ext}`,
      mimeType,
      sizeBytes: bytes.length,
      visibility: "private",
      data: bytes.toString("base64"),
      uploadedByParticipantId: input.participantId ?? null,
      uploadedByAdminId: input.adminId ?? null,
    })
    .returning({ id: fileUploadRecords.id });

  return {
    ok: true,
    data: {
      fileRecordId: record.id,
      fileName: safeName || `evidence.${ext}`,
      mimeType,
      sizeBytes: bytes.length,
    },
  };
}

/** Delete evidence rows (bytes live in Neon, no external file cleanup). */
export async function discardEvidenceUploads(fileRecordIds: string[]): Promise<void> {
  if (fileRecordIds.length === 0) return;
  try {
    const db = await getDb();
    await db.delete(fileUploadRecords).where(inArray(fileUploadRecords.id, fileRecordIds));
  } catch (error) {
    console.error("[evidence] discard uploads failed", error);
  }
}

export interface EvidenceFileRecord {
  id: string;
  seasonId: string | null;
  key: string;
  bucket: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByParticipantId: string | null;
}

/** Load evidence bytes from Neon. */
export async function readEvidenceFile(
  fileRecordId: string,
): Promise<{ ok: true; record: EvidenceFileRecord; bytes: Buffer } | { ok: false; error: string }> {
  const db = await getDb();
  const [record] = await db
    .select({
      id: fileUploadRecords.id,
      seasonId: fileUploadRecords.seasonId,
      key: fileUploadRecords.key,
      bucket: fileUploadRecords.bucket,
      fileName: fileUploadRecords.fileName,
      mimeType: fileUploadRecords.mimeType,
      sizeBytes: fileUploadRecords.sizeBytes,
      data: fileUploadRecords.data,
      uploadedByParticipantId: fileUploadRecords.uploadedByParticipantId,
    })
    .from(fileUploadRecords)
    .where(eq(fileUploadRecords.id, fileRecordId))
    .limit(1);
  if (!record) return { ok: false, error: "Evidence file not found." };

  const bytes = Buffer.from(record.data ?? "", "base64");
  return {
    ok: true,
    record: {
      id: record.id,
      seasonId: record.seasonId,
      key: record.key,
      bucket: record.bucket,
      fileName: record.fileName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      uploadedByParticipantId: record.uploadedByParticipantId,
    },
    bytes,
  };
}
