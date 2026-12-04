/** Certificates, medals/awards and achievements on professional profiles (optional, self-reported). */
export const CREDENTIAL_KINDS = ['CERTIFICATE', 'MEDAL', 'ACHIEVEMENT'] as const;
export type CredentialKind = (typeof CREDENTIAL_KINDS)[number];

export const CREDENTIAL_KIND_META: Record<CredentialKind, { label: string; plural: string; issuerLabel: string; dateLabel: string; titleHint: string }> = {
  CERTIFICATE: { label: 'Certificate', plural: 'Certificates', issuerLabel: 'Issuing organisation', dateLabel: 'Issued', titleHint: 'e.g. Licensed Electrician (Class A)' },
  MEDAL: { label: 'Medal or award', plural: 'Medals and awards', issuerLabel: 'Awarded by', dateLabel: 'Awarded', titleHint: 'e.g. Gold medal, State Skills Competition' },
  ACHIEVEMENT: { label: 'Achievement', plural: 'Achievements', issuerLabel: 'Organisation or event (optional)', dateLabel: 'Date', titleHint: 'e.g. 500+ homes wired without a complaint' },
};

/** Max credentials per professional. */
export const CREDENTIAL_LIMIT = 30;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 'YYYY-MM' or 'YYYY-MM-DD' -> 'Mar 2024'. */
export function monthLabel(ym: string | null | undefined): string {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  const i = Number(m) - 1;
  return MONTHS[i] ? `${MONTHS[i]} ${y}` : String(y ?? '');
}

/** True once the expiry month is over. */
export function isCredentialExpired(expiresOn: string | null | undefined, now = new Date()): boolean {
  if (!expiresOn) return false;
  const [y, m] = expiresOn.split('-').map(Number);
  if (!y || !m) return false;
  return now >= new Date(Date.UTC(y, m, 1)); // first day of the month after expiry
}

/** "Issued Mar 2024 · Expires Mar 2027" / "Awarded Jan 2023" / "Expired Jan 2024". */
export function credentialDateLine(c: { kind: CredentialKind; issuedOn: string | null; expiresOn: string | null }, now = new Date()): string {
  const parts: string[] = [];
  if (c.issuedOn) parts.push(`${CREDENTIAL_KIND_META[c.kind].dateLabel} ${monthLabel(c.issuedOn)}`);
  if (c.expiresOn) parts.push(`${isCredentialExpired(c.expiresOn, now) ? 'Expired' : 'Expires'} ${monthLabel(c.expiresOn)}`);
  else if (c.kind === 'CERTIFICATE' && c.issuedOn) parts.push('No expiry');
  return parts.join(' · ');
}

/** Showcase order: by kind (certificates, medals, achievements), newest first, undated last. */
export function sortCredentials<T extends { kind: CredentialKind; issuedOn: string | null; sortOrder?: number }>(list: T[]): T[] {
  return [...list].sort((a, b) =>
    CREDENTIAL_KINDS.indexOf(a.kind) - CREDENTIAL_KINDS.indexOf(b.kind)
    || (b.issuedOn ?? '').localeCompare(a.issuedOn ?? '')
    || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}
