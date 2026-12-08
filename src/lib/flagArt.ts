/** Real flag artwork, fetched one country at a time so the other flags never load. */
const FLAG_ART = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default" });

/** Address of one country's flag picture, or null when there is none for that code. */
export async function loadFlagArt(code: string): Promise<string | null> {
  const load = FLAG_ART[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`];
  if (!load) return null;
  try { return await load(); } catch { return null; }
}
