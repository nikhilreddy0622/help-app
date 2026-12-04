import { useState } from 'react';
import { BadgeCheck, ExternalLink, Medal, Trophy } from 'lucide-react';
import type { CredentialDto } from '@help/types';
import { CREDENTIAL_KIND_META, credentialDateLine, isCredentialExpired, sortCredentials } from '@help/domain';
import { Lightbox } from './Lightbox';

const STYLE: Record<CredentialDto['kind'], { Icon: typeof Medal; bg: string; fg: string }> = {
  CERTIFICATE: { Icon: BadgeCheck, bg: '#E3F4EF', fg: '#0B6E61' },
  MEDAL: { Icon: Medal, bg: '#FFF1D6', fg: '#9A5B00' },
  ACHIEVEMENT: { Icon: Trophy, bg: '#EAE8FF', fg: '#4B3FB5' },
};
const PREVIEW = 4;

/** Certificates, medals/awards and achievements (LinkedIn-style list). Renders nothing when none were added. */
export function Credentials({ list }: { list: CredentialDto[] }) {
  const [all, setAll] = useState(false);
  const [proof, setProof] = useState<string | null>(null);
  if (!list.length) return null;
  const sorted = sortCredentials(list);
  const shown = all ? sorted : sorted.slice(0, PREVIEW);
  return (
    <>
      <ul className="card divide-y divide-divider px-5">
        {shown.map((c) => {
          const s = STYLE[c.kind];
          const date = credentialDateLine(c);
          return (
            <li key={c.id} className="flex gap-4 py-4">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px]" style={{ background: s.bg, color: s.fg }} title={CREDENTIAL_KIND_META[c.kind].label}>
                <s.Icon className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-navy">{c.title}<span className="sr-only"> ({CREDENTIAL_KIND_META[c.kind].label})</span></p>
                {c.issuer && <p className="text-sm text-ink">{c.issuer}</p>}
                {date && <p className="text-sm text-muted">{date}{isCredentialExpired(c.expiresOn) && <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-subtle">Expired</span>}</p>}
                {c.credentialId && <p className="text-sm text-muted">Credential ID {c.credentialId}</p>}
                {c.description && <p className="mt-1 whitespace-pre-line text-sm text-subtle">{c.description}</p>}
                {(c.mediaUrl || c.credentialUrl) && (
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {c.mediaUrl && (
                      <button type="button" onClick={() => setProof(c.mediaUrl)} className="h-14 w-20 overflow-hidden rounded-md border border-line" aria-label={`View ${c.title}`}>
                        <img src={c.mediaUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                      </button>
                    )}
                    {c.credentialUrl && (
                      <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1.5 rounded-full border-2 border-line px-3 py-1 text-sm font-bold text-ink hover:border-brand" style={{ color: '#121722' }}>
                        Show credential <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">Added by the professional. Ask in chat if you'd like to see the original.</p>
        {sorted.length > PREVIEW && <button type="button" onClick={() => setAll((v) => !v)} className="flex-none text-sm font-bold text-brand">{all ? 'Show less' : `Show all ${sorted.length}`}</button>}
      </div>
      <Lightbox items={proof ? [{ id: 'proof', kind: 'IMAGE', url: proof, title: null, description: null }] : []} index={proof ? 0 : null} onIndex={() => undefined} onClose={() => setProof(null)} />
    </>
  );
}
