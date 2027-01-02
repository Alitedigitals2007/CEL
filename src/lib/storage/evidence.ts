import "server-only";
import { createHash, createHmac, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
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

interface S3Config {
  bucket: string;
  region: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
}

function s3Config(): S3Config | null {
  const bucket = process.env.EVIDENCE_STORAGE_BUCKET?.trim();
  const accessKeyId = process.env.EVIDENCE_STORAGE_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.EVIDENCE_STORAGE_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !accessKeyId || !secretAccessKey) return null;
  const region = process.env.EVIDENCE_STORAGE_REGION?.trim() || "auto";
  const endpoint =
    process.env.EVIDENCE_STORAGE_ENDPOINT?.trim().replace(/\/$/, "") ||
    `https://s3.${region}.amazonaws.com`;
  return { bucket, region, endpoint, accessKeyId, secretAccessKey };
}

function localEvidenceDir(): string {
  return process.env.EVIDENCE_STORAGE_DIR?.trim() || path.join(process.cwd(), ".data", "evidence");
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

/** Minimal SigV4 signed request for S3-compatible object storage. */
async function s3Request(
  config: S3Config,
  method: "GET" | "PUT" | "DELETE",
  key: string,
  body?: Buffer,
  contentType?: string,
): Promise<Response> {
  const url = new URL(`${config.endpoint}/${config.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? Buffer.alloc(0));

  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;

  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    method,
    url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = hmac(hmac(hmac(hmac(`AWS4${config.secretAccessKey}`, dateStamp), config.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");

  return fetch(url, {
    method,
    headers: {
      ...headers,
      Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body: body ? new Uint8Array(body) : undefined,
    cache: "no-store",
  });
}

async function s3Delete(config: S3Config, key: string): Promise<void> {
  const response = await s3Request(config, "DELETE", key);
  if (!response.ok && response.status !== 404) {
    console.error("[evidence] object storage delete failed", response.status);
  }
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

/** Validate, store and register an evidence upload. */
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
  const key = `evidence/${input.seasonId}/${randomUUID()}.${ext}`;
  const safeName = (file.name || `evidence.${ext}`).replace(/[^\w.\-\s]/g, "_").slice(0, 180);

  const s3 = s3Config();
  if (s3) {
    try {
      const response = await s3Request(s3, "PUT", key, bytes, mimeType);
      if (!response.ok) {
        console.error("[evidence] object storage upload failed", response.status, await response.text().catch(() => ""));
        return { ok: false, error: "Could not store the evidence file. Please try again." };
      }
    } catch (error) {
      console.error("[evidence] object storage upload error", error);
      return { ok: false, error: "Could not store the evidence file. Please try again." };
    }
  } else {
    if (process.env.VERCEL) {
      return {
        ok: false,
        error: "Evidence storage is not configured. Add the EVIDENCE_STORAGE_* environment variables.",
      };
    }
    const dir = localEvidenceDir();
    const destination = path.resolve(dir, key);
    const resolvedRoot = path.resolve(dir);
    if (!destination.startsWith(`${resolvedRoot}${path.sep}`)) {
      return { ok: false, error: "Invalid evidence storage key." };
    }
    try {
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, bytes);
    } catch (error) {
      console.error("[evidence] local storage write failed", error);
      return { ok: false, error: "Could not store the evidence file. Please try again." };
    }
  }

  const db = await getDb();
  const [record] = await db
    .insert(fileUploadRecords)
    .values({
      seasonId: input.seasonId,
      key,
      bucket: s3 ? s3.bucket : "local",
      fileName: safeName || `evidence.${ext}`,
      mimeType,
      sizeBytes: bytes.length,
      visibility: "private",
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

/** Roll back freshly uploaded evidence when the owning submission fails. */
export async function discardEvidenceUploads(fileRecordIds: string[]): Promise<void> {
  if (fileRecordIds.length === 0) return;
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: fileUploadRecords.id,
        key: fileUploadRecords.key,
        bucket: fileUploadRecords.bucket,
      })
      .from(fileUploadRecords)
      .where(inArray(fileUploadRecords.id, fileRecordIds));
    for (const row of rows) {
      try {
        if (row.bucket === "local") {
          const dir = localEvidenceDir();
          const destination = path.resolve(dir, row.key);
          if (destination.startsWith(`${path.resolve(dir)}${path.sep}`)) {
            await fs.rm(destination, { force: true });
          }
        } else {
          const s3 = s3Config();
          if (s3) await s3Delete(s3, row.key);
        }
      } catch (error) {
        console.error("[evidence] cleanup object failed", error);
      }
    }
    if (rows.length > 0) {
      await db.delete(fileUploadRecords).where(inArray(fileUploadRecords.id, rows.map((r) => r.id)));
    }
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

/** Load the bytes for a registered evidence file (admin or owner gated by caller). */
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
      uploadedByParticipantId: fileUploadRecords.uploadedByParticipantId,
    })
    .from(fileUploadRecords)
    .where(eq(fileUploadRecords.id, fileRecordId))
    .limit(1);
  if (!record) return { ok: false, error: "Evidence file not found." };

  if (record.bucket === "local") {
    const dir = localEvidenceDir();
    const destination = path.resolve(dir, record.key);
    const resolvedRoot = path.resolve(dir);
    if (!destination.startsWith(`${resolvedRoot}${path.sep}`)) {
      return { ok: false, error: "Invalid evidence storage key." };
    }
    try {
      const bytes = await fs.readFile(destination);
      return { ok: true, record, bytes };
    } catch (error) {
      console.error("[evidence] local storage read failed", error);
      return { ok: false, error: "Evidence file is unavailable." };
    }
  }

  const s3 = s3Config();
  if (!s3) return { ok: false, error: "Evidence storage is not configured." };
  try {
    const response = await s3Request(s3, "GET", record.key);
    if (!response.ok) {
      return { ok: false, error: "Evidence file is unavailable." };
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    return { ok: true, record, bytes };
  } catch (error) {
    console.error("[evidence] object storage read error", error);
    return { ok: false, error: "Evidence file is unavailable." };
  }
}
