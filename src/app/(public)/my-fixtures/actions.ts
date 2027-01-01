"use server";

import { getRequestMeta } from "@/lib/auth/request";
import {
  clearPlayerPortalCookie,
  setPlayerPortalCookie,
} from "@/lib/auth/player-session";
import {
  lookupParticipantByCelPlayerId,
} from "@/lib/registration/registration-service";
import { playerLookupSchema } from "@/lib/validation/registration";
import { zodFieldErrors, type ActionResult } from "@/lib/seasons/errors";

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

interface LookupAttempt {
  count: number;
  resetAt: number;
}

const attempts = new Map<string, LookupAttempt>();

function checkRateLimit(key: string): { limited: boolean; minutes: number } {
  const record = attempts.get(key);
  if (!record) return { limited: false, minutes: 0 };
  if (record.resetAt <= Date.now()) {
    attempts.delete(key);
    return { limited: false, minutes: 0 };
  }
  if (record.count >= MAX_ATTEMPTS) {
    return { limited: true, minutes: Math.ceil((record.resetAt - Date.now()) / 60_000) };
  }
  return { limited: false, minutes: 0 };
}

function registerFailure(key: string): void {
  const existing = attempts.get(key);
  if (existing && existing.resetAt > Date.now()) {
    existing.count += 1;
  } else {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  }
  if (attempts.size > 2000) {
    const now = Date.now();
    for (const [k, value] of attempts) {
      if (value.resetAt <= now) attempts.delete(k);
    }
  }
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
  const key = meta.ip ?? "unknown";
  const limit = checkRateLimit(key);
  if (limit.limited) {
    return {
      ok: false,
      error: `Too many lookup attempts. Try again in about ${limit.minutes} minute${limit.minutes === 1 ? "" : "s"}.`,
    };
  }

  const participant = await lookupParticipantByCelPlayerId(parsed.data.celPlayerId);
  if (!participant) {
    registerFailure(key);
    return {
      ok: false,
      error:
        "No active registration matches that CEL Player ID. Check the ID on your registration confirmation.",
    };
  }

  attempts.delete(key);
  await setPlayerPortalCookie(participant.id);
  return { ok: true, data: { name: participant.fullName } };
}

export async function playerSignOutAction(): Promise<void> {
  await clearPlayerPortalCookie();
}
