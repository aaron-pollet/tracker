/**
 * Parses a decimal the way people type it: "104,6" or "104.6" (phones in a comma locale show a comma key).
 * Empty or anything that isn't a plain non-negative number ("12kg", "1.2.3") is null.
 */
export function parseDecimal(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}
