import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const PLAYER_PORTAL_COOKIE = "cel_player_portal";
const PLAYER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function sessionSecret(): string {
  return (
    process.env.PLAYER_SESSION_SECRET?.trim() ||
    process.env.PAYSTACK_WEBHOOK_SECRET?.trim() ||
    "cel-player-portal-development-secret"
  );
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createPlayerPortalToken(
  participantId: string,
  ttlMs = PLAYER_SESSION_TTL_MS,
): { token: string; expiresAt: Date } {
  const expiresAtMs = Date.now() + ttlMs;
  const payload = `${participantId}.${expiresAtMs}`;
  const signature = sign(payload);
  return {
    token: `${payload}.${signature}`,
    expiresAt: new Date(expiresAtMs),
  };
}

export function verifyPlayerPortalToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [participantId, expiresRaw, signature] = parts;
  if (!participantId || !expiresRaw || !signature) return null;
  const expiresAtMs = Number(expiresRaw);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return null;
  const expected = sign(`${participantId}.${expiresRaw}`);
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(signature, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) return null;
  if (!timingSafeEqual(expectedBuffer, providedBuffer)) return null;
  return participantId;
}

export async function setPlayerPortalCookie(participantId: string): Promise<void> {
  const store = await cookies();
  const { token, expiresAt } = createPlayerPortalToken(participantId);
  store.set(PLAYER_PORTAL_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearPlayerPortalCookie(): Promise<void> {
  const store = await cookies();
  store.delete(PLAYER_PORTAL_COOKIE);
}

export async function getPlayerPortalParticipantId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(PLAYER_PORTAL_COOKIE)?.value;
  return verifyPlayerPortalToken(token);
}
