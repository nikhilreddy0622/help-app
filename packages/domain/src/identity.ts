/**
 * The identity line shown under a person's name everywhere, like a shop signboard:
 * "Electrician since 2012". Falls back to just the work when experience is unknown or under a year.
 */
export function workSince(work: string, experienceYears: number | null | undefined, now = new Date()): string {
  const w = work.trim();
  if (!experienceYears || experienceYears < 1) return w;
  return `${w} since ${now.getFullYear() - Math.floor(experienceYears)}`;
}

/** help ID: 8 digits, first 1–9. Stored as digits ("81855133"), shown as "HLP 8185 5133". */
export const HELP_ID_RE = /^[1-9]\d{7}$/;
export function formatHelpId(digits: string | null | undefined): string {
  if (!digits || !HELP_ID_RE.test(digits)) return 'HLP •••• ••••';
  return `HLP ${digits.slice(0, 4)} ${digits.slice(4)}`;
}
/** Reads what people type or scan: "HLP 8185 5133", "hlp-81855133", "8185 5133". Returns the 8 digits or null. */
export function parseHelpId(input: string): string | null {
  const d = input.trim().replace(/^hlp/i, '').replace(/[\s\-.]/g, '');
  return HELP_ID_RE.test(d) ? d : null;
}
/** A fresh random help ID (caller retries on the rare clash; the column is unique). */
export function newHelpId(rand: () => number = Math.random): string {
  return String(10_000_000 + Math.floor(rand() * 90_000_000));
}

/** Short work name for cards: "Crop Farming & Cultivation Services" → "Crop Farming". */
export function shortWork(name: string): string {
  let n = name.replace(/\s+(services?|service providers?)$/i, '').trim();
  if (n.length > 24 && n.includes(' & ')) n = n.split(' & ')[0]!.trim();
  return n;
}
