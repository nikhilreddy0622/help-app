import { LEGAL_DOCS, type LegalDoc } from '@help/domain';

export type { LegalDoc };
/** Same documents as the website (/legal/:slug), shared from @help/domain. */
// The iOS app sells nothing, so the payments refund policy is not listed here (it stays on the website).
const { 'cancellation-refund': _refunds, ...docs } = LEGAL_DOCS;
export const LEGAL: Record<string, LegalDoc> = docs;
