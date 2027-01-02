export function resolveAppUrl(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return "http://localhost:3000";
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}
