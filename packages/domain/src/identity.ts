/**
 * The identity line shown under a person's name everywhere, like a shop signboard:
 * "Electrician since 2012". Falls back to just the work when experience is unknown or under a year.
 */
export function workSince(work: string, experienceYears: number | null | undefined, now = new Date()): string {
  const w = work.trim();
  if (!experienceYears || experienceYears < 1) return w;
  return `${w} since ${now.getFullYear() - Math.floor(experienceYears)}`;
}

/** help ID: 8 digits, first 1–9. Stored as digits ("81855133"), shown with the state code: "AP 8185 5133". */
export const HELP_ID_RE = /^[1-9]\d{7}$/;
export function formatHelpId(digits: string | null | undefined, state?: string | null): string {
  const pre = state && /^[A-Z]{2}$/.test(state) ? state : 'IN';
  if (!digits || !HELP_ID_RE.test(digits)) return `${pre} •••• ••••`;
  return `${pre} ${digits.slice(0, 4)} ${digits.slice(4)}`;
}
/** Reads what people type or scan: "AP 8185 5133", "HLP 8185 5133", "hlp-81855133", "8185 5133". Returns the 8 digits or null. */
export function parseHelpId(input: string): string | null {
  const d = input.trim().replace(/^[a-z]{2,3}(?=[\s\-.]*\d)/i, '').replace(/[\s\-.]/g, '');
  return HELP_ID_RE.test(d) ? d : null;
}

/** State/UT code from an Indian PIN code (India Post ranges). Unknown → null. */
const PIN_STATE: [number, number, string][] = [
  [110, 110, 'DL'], [120, 136, 'HR'], [160, 160, 'CH'], [140, 159, 'PB'], [171, 177, 'HP'], [194, 194, 'LA'], [180, 193, 'JK'],
  [246, 249, 'UK'], [262, 263, 'UK'], [200, 285, 'UP'], [300, 345, 'RJ'], [360, 396, 'GJ'], [403, 403, 'GA'], [400, 445, 'MH'],
  [450, 488, 'MP'], [490, 497, 'CG'], [500, 509, 'TG'], [515, 535, 'AP'], [560, 591, 'KA'], [605, 605, 'PY'], [600, 643, 'TN'],
  [670, 695, 'KL'], [737, 737, 'SK'], [744, 744, 'AN'], [700, 743, 'WB'], [751, 770, 'OD'], [781, 788, 'AS'], [790, 792, 'AR'],
  [793, 794, 'ML'], [795, 795, 'MN'], [796, 796, 'MZ'], [797, 798, 'NL'], [799, 799, 'TR'],
  [813, 816, 'JH'], [822, 822, 'JH'], [825, 835, 'JH'], [800, 855, 'BR'],
];
export function stateCodeFromPin(pin: string | null | undefined): string | null {
  if (!pin || !/^\d{6}$/.test(pin)) return null;
  const n = Number(pin.slice(0, 3));
  return PIN_STATE.find(([a, z]) => n >= a && n <= z)?.[2] ?? null;
}
/** States and union territories of India, by the same codes as stateCodeFromPin. */
export const INDIAN_STATES: { code: string; name: string }[] = [
  ['AN', 'Andaman and Nicobar Islands'], ['AP', 'Andhra Pradesh'], ['AR', 'Arunachal Pradesh'], ['AS', 'Assam'], ['BR', 'Bihar'],
  ['CH', 'Chandigarh'], ['CG', 'Chhattisgarh'], ['DN', 'Dadra and Nagar Haveli and Daman and Diu'], ['DL', 'Delhi'], ['GA', 'Goa'],
  ['GJ', 'Gujarat'], ['HR', 'Haryana'], ['HP', 'Himachal Pradesh'], ['JK', 'Jammu and Kashmir'], ['JH', 'Jharkhand'],
  ['KA', 'Karnataka'], ['KL', 'Kerala'], ['LA', 'Ladakh'], ['LD', 'Lakshadweep'], ['MP', 'Madhya Pradesh'], ['MH', 'Maharashtra'],
  ['MN', 'Manipur'], ['ML', 'Meghalaya'], ['MZ', 'Mizoram'], ['NL', 'Nagaland'], ['OD', 'Odisha'], ['PY', 'Puducherry'],
  ['PB', 'Punjab'], ['RJ', 'Rajasthan'], ['SK', 'Sikkim'], ['TN', 'Tamil Nadu'], ['TG', 'Telangana'], ['TR', 'Tripura'],
  ['UP', 'Uttar Pradesh'], ['UK', 'Uttarakhand'], ['WB', 'West Bengal'],
].map(([code, name]) => ({ code: code!, name: name! }));
export const STATE_CODES = INDIAN_STATES.map((s) => s.code);
export const stateName = (code: string) => INDIAN_STATES.find((s) => s.code === code)?.name ?? code;

/** "Works around Indiranagar" / "Works across Andhra Pradesh, Telangana" / "Works across India". */
export function workAreaLabel(scope: 'LOCAL' | 'STATE' | 'COUNTRY', states: string[], local?: string | null): string {
  if (scope === 'COUNTRY') return 'Works across India';
  if (scope === 'STATE' && states.length) return `Works across ${states.map(stateName).join(', ')}`;
  return local ? `Works around ${local}` : 'Works locally';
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
