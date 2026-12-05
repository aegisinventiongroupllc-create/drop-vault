// DTT is open worldwide. The only regions it cannot serve are those under comprehensive U.S. sanctions,
// which bind DTT Media LLC as a U.S. company whatever the site's own policy is.
// ISO 3166-1 alpha-2 codes.

export const BLOCKED_COUNTRY_CODES: ReadonlySet<string> = new Set([
  "CU", // Cuba
  "IR", // Iran
  "KP", // North Korea
  "SY", // Syria
]);

export const isBlockedCountry = (code?: string | null): boolean => {
  if (!code) return false;
  return BLOCKED_COUNTRY_CODES.has(code.toUpperCase());
};
