import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format kobo as Naira, e.g. 50000 → ₦500. */
export function formatNaira(kobo: number, options?: { compact?: boolean }): string {
  const naira = kobo / 100;
  if (options?.compact && naira >= 1_000_000) {
    return `₦${(naira / 1_000_000).toFixed(naira % 1_000_000 === 0 ? 0 : 1)}M`;
  }
  if (options?.compact && naira >= 1000) {
    return `₦${(naira / 1000).toFixed(naira % 1000 === 0 ? 0 : 1)}k`;
  }
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: naira % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(naira);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-NG").format(value);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Convert a kobo value to a naira number for form inputs. */
export function koboToNaira(kobo: number): number {
  return Math.round(kobo) / 100;
}

/** Convert a naira form value to integer kobo. */
export function nairaToKobo(naira: number): number {
  return Math.round((Number.isFinite(naira) ? naira : 0) * 100);
}
