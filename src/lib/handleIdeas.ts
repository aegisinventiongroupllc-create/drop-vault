/** Public avatar names: 3–24 letters, numbers, underscores or periods. */
export const HANDLE_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$/;

/** Close alternatives to a taken avatar name, each still a valid name. */
export function handleIdeas(name: string): string[] {
  const base = name.replace(/[._]+$/, "");
  const fit = (prefix: string, suffix: string) => `${prefix}${base.slice(0, 24 - prefix.length - suffix.length)}${suffix}`;
  const ideas = [fit("", "_dtt"), fit("", "_1"), fit("the_", ""), fit("", ".x"), fit("", "_2"), fit("real_", "")];
  return [...new Set(ideas)].filter((idea) => HANDLE_PATTERN.test(idea) && idea.toLowerCase() !== name.toLowerCase());
}

/** The first few alternatives the server says are free. */
export async function openHandles(name: string, isFree: (candidate: string) => Promise<boolean>, want = 3): Promise<string[]> {
  const checked = await Promise.all(handleIdeas(name).map(async (idea) => ((await isFree(idea).catch(() => false)) ? idea : null)));
  return checked.filter((idea): idea is string => !!idea).slice(0, want);
}
