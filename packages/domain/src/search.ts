/**
 * Search box matching, shared by the app and the website.
 * A typed word is matched against the service catalogue first ("cardiologist", "plumber", "AC"),
 * so a service search opens that category instead of a loose text search. Anything that is not a
 * service (for example a person's name) falls through to the professional search.
 */
export interface SearchableCategory { id: string; name: string; slug: string; parentId: string | null; keywords?: string[]; subgroup?: string | null }
export interface CategoryMatch<T extends SearchableCategory> { item: T; score: number; exact: boolean }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Light stemming so "plumbers", "tutors", "cleaning" and "classes" still match. */
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(ing|ers|er|es|s)$/, '');

function scoreText(text: string, q: string): number {
  const t = norm(text);
  if (!t) return 0;
  if (t === q) return 100;
  if (stem(t) === stem(q)) return 95;
  if (t.startsWith(q)) return 80;
  const words = t.split(' ');
  if (!q.includes(' ') && words.some((w) => w === q || (q.length >= 4 && stem(w) === stem(q)))) return 88; // "tutor" -> "Home tutor"
  if (words.some((w) => w.startsWith(q))) return 70;
  if (q.length >= 4 && words.some((w) => stem(w) === stem(q))) return 70;
  if (q.length >= 3 && t.includes(q)) return 45;
  return 0;
}

/** Ranked catalogue matches for a typed query. Services (with a parent) rank above whole groups at equal score. */
export function matchCategories<T extends SearchableCategory>(cats: readonly T[], query: string, limit = 6): CategoryMatch<T>[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const out: CategoryMatch<T>[] = [];
  for (const c of cats) {
    const own = scoreText(c.name, q);
    const kw = Math.max(0, ...(c.keywords ?? []).map((k) => scoreText(k, q) - 5));
    const sub = c.subgroup ? scoreText(c.subgroup, q) - 15 : 0;
    const score = Math.max(own, kw, sub);
    if (score <= 0) continue;
    out.push({ item: c, score: score + (c.parentId ? 1 : 0), exact: own >= 95 || kw >= 90 });
  }
  return out.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length).slice(0, limit);
}

/**
 * The category a submitted search should open directly, or null to run a normal search.
 * Opens it when the query names a service exactly (name or keyword), or when one match clearly leads.
 */
export function directCategory<T extends SearchableCategory>(cats: readonly T[], query: string): T | null {
  const [first, second] = matchCategories(cats, query, 2);
  if (!first) return null;
  if (first.exact) return first.item;
  if (first.score >= 80 && (!second || first.score - second.score >= 15)) return first.item;
  return null;
}

/** True when a professional's display name contains every typed word (used to show "People" results). */
export function nameMatches(displayName: string, query: string): boolean {
  const n = norm(displayName);
  const words = norm(query).split(' ').filter(Boolean);
  return words.length > 0 && words.every((w) => n.split(' ').some((x) => x.startsWith(w)));
}

/**
 * Icon key for one kind of work, guessed from its name and keywords, so tiles in a row don't all repeat
 * the group icon. Keys are lucide icon names known to both apps' CategoryIcon maps; null = use the group icon.
 * Order matters: specific trades first, generic words ("repair") last.
 */
const WORK_ICONS: [RegExp, string][] = [
  [/electric|wiring|inverter/, 'zap'], [/plumb|pipe|tank|borewell/, 'droplets'], [/\bac\b|air ?condition|refrigerat|fridge|cooler/, 'snowflake'],
  [/paint|polish|whitewash/, 'paint-roller'], [/pest|termite/, 'bug'], [/clean|maid|housekeep|laundry|wash/, 'sparkles'],
  [/carpent|furniture|wood|modular/, 'hammer'], [/mason|tile|weld|construct|contractor|civil|plaster|fabricat/, 'hard-hat'],
  [/architect|interior|draft|survey/, 'drafting-compass'], [/music|guitar|piano|sing|vocal|drum|violin|tabla/, 'music'],
  [/dance|zumba|fitness|gym|trainer|sport|swim|martial|cricket/, 'dumbbell'], [/yoga|meditat/, 'flower-2'],
  [/tutor|teach|tuition|coach|class|lesson|instructor|exam|school/, 'book-open'],
  [/beaut|makeup|salon|hair|barber|groom(?!ing.*pet)|nail|spa\b|mehendi|henna/, 'scissors'],
  [/photo|video|camera|film|drone/, 'camera'], [/driver|chauffeur|taxi|cab\b|valet/, 'car'],
  [/cook|chef|cater|baker|cake|tiffin|food/, 'chef-hat'], [/tailor|stitch|garment|boutique|embroider|alteration/, 'shirt'],
  [/garden|lawn|plant|landscap|nursery/, 'sprout'], [/pet|dog|cat\b|veterin|animal/, 'paw-print'],
  [/nurs|elder|physio|therap|counsel|diet|nutrition|health|doctor|caregiver|care\b/, 'heart-pulse'],
  [/lawyer|legal|notary|advocate|affidavit/, 'scale'], [/account|tax|gst|audit|financ|insur|loan|bookkeep/, 'landmark'],
  [/security|guard|cctv|bouncer/, 'shield-check'], [/mover|packer|shifting|transport|truck|tempo|deliver|courier|logistic/, 'truck'],
  [/event|wedding|decor|party|dj\b|anchor|emcee|band/, 'party-popper'], [/print|xerox|flex/, 'printer'],
  [/translat|interpret|language/, 'languages'], [/travel|tour|guide|ticket/, 'luggage'], [/solar|energy|battery/, 'sun'],
  [/marketing|seo|social media|advertis|content/, 'megaphone'], [/real estate|property|broker|rent|lease/, 'key-round'],
  [/mobile|phone|smartphone/, 'smartphone'], [/laptop|computer|software|developer|website|\bapp\b|it support|network/, 'laptop'],
  [/design|logo|animat|artist|3d|illustrat/, 'palette'], [/tyre|wheel|vehicle|tow|roadside|automobile/, 'car'],
  [/data|cloud|analyst|google ads|cyber|ai/, 'laptop'], [/farm|agricultur|tractor|hydroponic|crop|dairy/, 'sprout'],
  [/marble|granite|waterproof|roof|flooring/, 'hard-hat'], [/engineer|structural/, 'drafting-compass'], [/sweet|mithai/, 'chef-hat'],
  [/loading|unloading|labour/, 'truck'], [/magician|voice|mimicry|comedian/, 'party-popper'], [/consult|recruit|hr|visa|patent|trademark|agency/, 'briefcase'],
  [/mechanic|repair|service|technician|install|maintenance|machin|cnc|automation/, 'wrench'],
];
export function workIcon(name: string, keywords: readonly string[] = []): string | null {
  const text = norm([name, ...keywords].join(' '));
  for (const [re, key] of WORK_ICONS) if (re.test(text)) return key;
  return null;
}
