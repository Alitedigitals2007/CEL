/**
 * Timezone-aware date helpers.
 *
 * CEL seasons run on a configured IANA timezone (default Africa/Lagos).
 * Competition dates entered in the admin wizard are wall-clock dates/times in
 * that timezone and are stored as UTC timestamptz values in PostgreSQL.
 */

export const DEFAULT_TIMEZONE = "Africa/Lagos";

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function zonedParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const out: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out;
}

/** Minutes that the given timezone is ahead of UTC at `date` (Lagos = +60). */
export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - date.getTime()) / 60_000);
}

/**
 * Convert a wall-clock datetime string in `timeZone` ("YYYY-MM-DDTHH:mm")
 * into a UTC Date. Handles DST boundaries with a second-pass correction.
 */
export function zonedDateTimeToUtc(local: string, timeZone: string): Date {
  const [datePart, timePart = "00:00"] = local.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  const offset1 = getTimeZoneOffsetMinutes(new Date(guess), timeZone);
  let ts = guess - offset1 * 60_000;
  const offset2 = getTimeZoneOffsetMinutes(new Date(ts), timeZone);
  if (offset2 !== offset1) ts = guess - offset2 * 60_000;
  return new Date(ts);
}

/** Format a UTC date as a value for <input type="datetime-local"> in `timeZone`. */
export function utcToZonedInput(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Format a UTC date as "YYYY-MM-DD" in `timeZone`. */
export function utcToDateString(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Parse "YYYY-MM-DD" to a UTC midnight timestamp (calendar arithmetic only). */
export function dateStringToUtcMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const ms = dateStringToUtcMs(dateStr) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Inclusive difference in calendar days: 2027-01-01 → 2027-01-02 = 1. */
export function diffCalendarDays(startDate: string, endDate: string): number {
  return Math.round((dateStringToUtcMs(endDate) - dateStringToUtcMs(startDate)) / 86_400_000);
}

/** Start of a calendar day in the season timezone, as UTC. */
export function startOfZonedDay(dateStr: string, timeZone: string): Date {
  return zonedDateTimeToUtc(`${dateStr}T00:00`, timeZone);
}

/** End of a calendar day in the season timezone, as UTC. */
export function endOfZonedDay(dateStr: string, timeZone: string): Date {
  return zonedDateTimeToUtc(`${dateStr}T23:59`, timeZone);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

/** Display helpers (server or client). */
export function formatDate(
  date: Date | string | null | undefined,
  timeZone: string = DEFAULT_TIMEZONE,
  opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeZone, ...opts }).format(d);
}

export function formatDateTime(
  date: Date | string | null | undefined,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatDate(date, timeZone, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTime(
  date: Date | string | null | undefined,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatDate(date, timeZone, { hour: "numeric", minute: "2-digit" });
}
