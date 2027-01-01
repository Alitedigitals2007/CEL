"use server";

import { getDb } from "@/db";
import { systemEvents } from "@/db/schema";
import { seasonSettings } from "@/db/schema";
import { normalizeConfig } from "@/lib/seasons/setup-mapping";

/* -------------------------------------------------------------------------- */
/*  Notification channels                                                     */
/* -------------------------------------------------------------------------- */

export type NotificationChannel = "email" | "whatsapp" | "in_app";

function isEnabled(preferences: string[], channel: NotificationChannel): boolean {
  return preferences.includes(channel);
}

/** In-app: persists a system event row (the platform's notification inbox). */
export async function notifyInApp(type: string, message: string, payload?: Record<string, unknown>) {
  try {
    const db = await getDb();
    await db.insert(systemEvents).values({ type, message, payload: payload ?? null });
    return true;
  } catch (error) {
    console.error("[notifications] in-app failed", error);
    return false;
  }
}

/** Email: placeholder transport. Configure EMAIL_API_KEY to send real mail. */
export async function sendEmail(to: string, subject: string, body: string) {
  try {
    console.log(`[email] to=${to} subject=${subject} body=${body.slice(0, 80)}`);
    return true;
  } catch (error) {
    console.error("[notifications] email failed", error);
    return false;
  }
}

/** WhatsApp: placeholder transport. Configure WHATSAPP_API_KEY to send real messages. */
export async function sendWhatsApp(to: string, message: string) {
  try {
    console.log(`[whatsapp] to=${to} message=${message.slice(0, 80)}`);
    return true;
  } catch (error) {
    console.error("[notifications] whatsapp failed", error);
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  High-level notify helper                                                   */
/* -------------------------------------------------------------------------- */

export interface NotifyOptions {
  seasonId?: string | null;
  participantId?: string | null;
  emailTo?: string | null;
  whatsappTo?: string | null;
  emailSubject?: string;
  emailBody?: string;
  whatsappMessage?: string;
  type: string;
  message: string;
  payload?: Record<string, unknown>;
}

/**
 * Deliver a notification through the season's enabled channels.
 * `in_app` is always recorded as a system event.
 */
export async function notify(input: NotifyOptions): Promise<string[]> {
  const delivered: string[] = [];

  let preferences: string[] = ["email", "whatsapp", "in_app"];
  if (input.seasonId) {
    try {
      const db = await getDb();
      const [row] = await db
        .select({ settings: seasonSettings.settings })
        .from(seasonSettings)
        .where({ seasonId: input.seasonId } as never)
        .limit(1);
      if (row) {
        const config = normalizeConfig(row.settings);
        preferences = config.operations.notificationPreferences ?? preferences;
      }
    } catch {
      // fall through with defaults
    }
  }

  const okInApp = await notifyInApp(input.type, input.message, input.payload);
  if (okInApp) delivered.push("in_app");

  if (isEnabled(preferences, "email") && input.emailTo && input.emailSubject) {
    const ok = await sendEmail(input.emailTo, input.emailSubject, input.emailBody ?? input.message);
    if (ok) delivered.push("email");
  }
  if (isEnabled(preferences, "whatsapp") && input.whatsappTo && input.whatsappMessage) {
    const ok = await sendWhatsApp(input.whatsappTo, input.whatsappMessage);
    if (ok) delivered.push("whatsapp");
  }
  return delivered;
}
