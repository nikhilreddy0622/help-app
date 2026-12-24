import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { tileColor } from '@help/ui-tokens';
import { SITE_QR } from './siteQr';

/** Made-up people, only to show what a card looks like. The card is always labelled "Sample". */
const SAMPLES = [
  { name: 'Lakshmi Devi', work: 'Tailor since 2009', area: 'Guntur', id: 'IN 0000 0001' },
  { name: 'Joseph Mathew', work: 'Boat builder since 1998', area: 'Kochi', id: 'IN 0000 0002' },
  { name: 'Fatima Khan', work: 'Home tutor since 2016', area: 'Hyderabad', id: 'IN 0000 0003' },
  { name: 'Arjun Rao', work: 'Electrician since 2012', area: 'Bengaluru', id: 'IN 0000 0004' },
];

/** The help card (owner sketch): photo left; name, work, area right; help ID bottom-left; "help Bharat" and QR on the right. */
export function HelpCard({ cycle = false, className = '' }: { cycle?: boolean; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!cycle || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % SAMPLES.length), 4000);
    return () => clearInterval(t);
  }, [cycle]);
  const s = SAMPLES[i]!;
  const t = tileColor(s.name);
  return (
    <div role="img" aria-label="A sample help card with a name, work, area, help ID and QR code" className={`relative aspect-[1.6] w-full overflow-hidden rounded-xl bg-ink p-5 text-left text-white shadow-lift sm:p-6 ${className}`}>
      <span className="absolute inset-x-0 top-0 h-1 bg-marigold" aria-hidden />
      <div className="flex h-full flex-col justify-between" aria-hidden>
        <div key={i} className={`${i > 0 ? 'animate-card-in' : ''} flex items-center gap-4 sm:gap-5`}>
          <span className="flex aspect-[5/6] w-[26%] flex-none items-center justify-center rounded-md font-display text-3xl font-semibold" style={{ background: t.bg, color: t.fg }}>{s.name.split(' ').map((w) => w[0]).join('')}</span>
          <span className="min-w-0">
            <span className="block truncate font-display text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{s.name}</span>
            <span className="mt-1.5 block truncate text-[15px] font-medium text-[#FFC56B] sm:text-base">{s.work}</span>
            <span className="mt-1.5 flex items-center gap-1.5 text-sm text-[#BDB3A4]"><MapPin className="h-3.5 w-3.5" />{s.area}</span>
          </span>
        </div>
        <div className="flex items-end justify-between gap-4">
          <span>
            <span className="block text-xs text-[#A89D8D]">Sample help ID</span>
            <span className="block text-base font-semibold tracking-[0.08em] tabular-nums">{s.id}</span>
            <span className="mt-1.5 block text-[15px] font-semibold">help <span className="text-marigold">Bharat</span></span>
          </span>
          <span className="w-[19%] flex-none rounded-sm bg-white p-1.5"><svg viewBox={`0 0 ${SITE_QR.size} ${SITE_QR.size}`} shapeRendering="crispEdges" className="block w-full"><path d={SITE_QR.path} fill="#17140F" /></svg></span>
        </div>
      </div>
    </div>
  );
}
