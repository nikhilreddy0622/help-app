/**
 * The identity line shown under a person's name everywhere, like a shop signboard:
 * "Electrician since 2012". Falls back to just the work when experience is unknown or under a year.
 */
export function workSince(work: string, experienceYears: number | null | undefined, now = new Date()): string {
  const w = work.trim();
  if (!experienceYears || experienceYears < 1) return w;
  return `${w} since ${now.getFullYear() - Math.floor(experienceYears)}`;
}
