"use server";

import { getRequestMeta } from "@/lib/auth/request";
import {
  clearPlayerPortalCookie,
  setPlayerPortalCookie,
  getPlayerPortalParticipantId,
} from "@/lib/auth/player-session";
import {
  findActiveParticipantsForRecovery,
  lookupParticipantByCelPlayerId,
} from "@/lib/registration/registration-service";
import { playerLookupSchema, playerRecoverySchema } from "@/lib/validation/registration";
import { zodFieldErrors, type ActionResult } from "@/lib/seasons/errors";
import {
  checkRateLimit,
  recordRateLimitFailure,
  resetRateLimit,
} from "@/lib/security/rate-limit";
import { discardEvidenceUploads, storeEvidenceFile } from "@/lib/storage/evidence";
import {
  confirmResultSubmission,
  createComplaint,
  submitResult,
} from "@/lib/competition/results";

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_EVIDENCE_FILES = 6;

const COMPLAINT_CATEGORIES = [
  "opponent_unresponsive",
  "opponent_refused",
  "score_disagreement",
  "technical_disconnection",
  "manipulated_evidence",
  "other",
] as const;

type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

function lookupRateKey(ip: string | null): string {
  return `player-lookup:${ip ?? "unknown"}`;
}

export async function playerLookupAction(
  input: unknown,
): Promise<ActionResult<{ name: string }>> {
  const parsed = playerLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid CEL Player ID in the format CEL-XXXX-XXXX-XXXX.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const meta = await getRequestMeta();
  const key = lookupRateKey(meta.ip);
  const limit = await checkRateLimit(key, MAX_ATTEMPTS);
  if (limit.limited) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterMs / 60_000));
    return {
      ok: false,
      error: `Too many lookup attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const participant = await lookupParticipantByCelPlayerId(parsed.data.celPlayerId);
  if (!participant) {
    await recordRateLimitFailure(key, {
      max: MAX_ATTEMPTS,
      windowMs: WINDOW_MS,
      lockMs: WINDOW_MS,
    });
    return {
      ok: false,
      error:
        "No active registration matches that CEL Player ID. Check the ID on your registration confirmation.",
    };
  }

  await resetRateLimit(key);
  await setPlayerPortalCookie(participant.id);
  return { ok: true, data: { name: participant.fullName } };
}

export async function playerRecoveryAction(
  input: unknown,
): Promise<ActionResult<{ matches: { fullName: string; celPlayerId: string }[] }>> {
  const parsed = playerRecoverySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email address or phone number.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const meta = await getRequestMeta();
  const key = `player-recovery:${meta.ip ?? "unknown"}`;
  const limit = await checkRateLimit(key, MAX_ATTEMPTS);
  if (limit.limited) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterMs / 60_000));
    return {
      ok: false,
      error: `Too many recovery attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const matches = await findActiveParticipantsForRecovery(parsed.data.identifier);
  if (matches.length === 0) {
    await recordRateLimitFailure(key, {
      max: MAX_ATTEMPTS,
      windowMs: WINDOW_MS,
      lockMs: WINDOW_MS,
    });
    return {
      ok: false,
      error:
        "No active player matches that email or phone number. Use the CEL Player ID from your registration confirmation instead.",
    };
  }

  await resetRateLimit(key);
  return {
    ok: true,
    data: {
      matches: matches.map((match) => ({
        fullName: match.fullName,
        celPlayerId: match.celPlayerId,
      })),
    },
  };
}

export async function playerSignOutAction(): Promise<void> {
  await clearPlayerPortalCookie();
}

async function uploadEvidenceFromForm(
  formData: FormData,
  seasonId: string,
  participantId: string,
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  const entries = formData
    .getAll("evidence")
    .filter((entry): entry is File => typeof entry === "object" && entry !== null && "arrayBuffer" in entry);
  const files = entries.filter((file) => file.size > 0);
  if (files.length > MAX_EVIDENCE_FILES) {
    return { ok: false, error: `Attach at most ${MAX_EVIDENCE_FILES} evidence files.` };
  }
  const ids: string[] = [];
  for (const file of files) {
    const stored = await storeEvidenceFile({ file, seasonId, participantId });
    if (!stored.ok) {
      await discardEvidenceUploads(ids);
      return { ok: false, error: stored.error };
    }
    ids.push(stored.data.fileRecordId);
  }
  return { ok: true, ids };
}

export async function submitResultAction(
  formData: FormData,
): Promise<ActionResult<{ submissionId: string; status: string }>> {
  const participantId = await getPlayerPortalParticipantId();
  if (!participantId) {
    return { ok: false, error: "Your player session has expired. Look up your CEL Player ID again." };
  }
  const seasonId = String(formData.get("seasonId") ?? "").trim();
  const fixtureId = String(formData.get("fixtureId") ?? "").trim();
  const homeScore = Number(formData.get("homeScore"));
  const awayScore = Number(formData.get("awayScore"));
  const notesRaw = formData.get("notes");
  const notes = typeof notesRaw === "string" && notesRaw.trim() ? notesRaw.trim().slice(0, 500) : null;

  if (!seasonId || !fixtureId) {
    return { ok: false, error: "Missing fixture information. Refresh the page and try again." };
  }
  if (!Number.isInteger(homeScore) || !Number.isInteger(awayScore) || homeScore < 0 || awayScore < 0) {
    return { ok: false, error: "Enter valid non-negative whole-number scores." };
  }

  const upload = await uploadEvidenceFromForm(formData, seasonId, participantId);
  if (!upload.ok) return upload;

  const result = await submitResult({
    participantId,
    seasonId,
    fixtureId,
    homeScore,
    awayScore,
    notes,
    evidenceFileIds: upload.ids,
  });
  if (!result.ok) {
    await discardEvidenceUploads(upload.ids);
    return result;
  }
  return result;
}

export async function confirmResultAction(
  submissionId: string,
): Promise<ActionResult<{ submissionId: string; status: string }>> {
  const participantId = await getPlayerPortalParticipantId();
  if (!participantId) {
    return { ok: false, error: "Your player session has expired. Look up your CEL Player ID again." };
  }
  if (!submissionId) return { ok: false, error: "Missing submission reference." };
  return confirmResultSubmission({ participantId, submissionId });
}

export async function submitComplaintAction(
  formData: FormData,
): Promise<ActionResult<{ complaintId: string }>> {
  const participantId = await getPlayerPortalParticipantId();
  if (!participantId) {
    return { ok: false, error: "Your player session has expired. Look up your CEL Player ID again." };
  }
  const seasonId = String(formData.get("seasonId") ?? "").trim();
  const fixtureId = String(formData.get("fixtureId") ?? "").trim();
  const categoryRaw = String(formData.get("category") ?? "");
  const explanation = String(formData.get("explanation") ?? "").trim();
  if (!seasonId || !fixtureId) {
    return { ok: false, error: "Missing fixture information. Refresh the page and try again." };
  }
  if (!COMPLAINT_CATEGORIES.includes(categoryRaw as ComplaintCategory)) {
    return { ok: false, error: "Choose a complaint category." };
  }
  if (explanation.length < 10) {
    return { ok: false, error: "Describe the issue in at least 10 characters." };
  }

  const upload = await uploadEvidenceFromForm(formData, seasonId, participantId);
  if (!upload.ok) return upload;

  const result = await createComplaint({
    participantId,
    seasonId,
    fixtureId,
    category: categoryRaw as ComplaintCategory,
    explanation,
    evidenceFileIds: upload.ids,
  });
  if (!result.ok) {
    await discardEvidenceUploads(upload.ids);
    return result;
  }
  return result;
}
