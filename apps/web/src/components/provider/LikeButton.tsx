import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import type { ProviderPublicProfile } from '@help/types';
import { useApi } from '../../lib/api';
import { useAuth } from '../../state/AuthContext';

/** One like per person, can be taken back. Only the count is public. (Stored as a recommendation on the server.) */
export function LikeButton({ p }: { p: ProviderPublicProfile }) {
  const api = useApi();
  const nav = useNavigate();
  const loc = useLocation();
  const { status } = useAuth();
  const [on, setOn] = useState(p.recommendedByMe);
  const [n, setN] = useState(p.recommendCount);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOn(p.recommendedByMe); setN(p.recommendCount); }, [p.recommendedByMe, p.recommendCount]);

  const toggle = async () => {
    if (status !== 'authed') { nav(`/login?next=${encodeURIComponent(loc.pathname)}`); return; }
    if (busy) return;
    const next = !on;
    setOn(next); setN((x) => x + (next ? 1 : -1)); setBusy(true);
    try {
      const r = next ? await api.providers.recommend(p.id) : await api.providers.unrecommend(p.id);
      setN(r.count);
    } catch {
      setOn(!next); setN((x) => x + (next ? -1 : 1));
    } finally { setBusy(false); }
  };

  return (
    <button type="button" onClick={() => void toggle()} aria-pressed={on} aria-label={on ? `You like ${p.displayName}. Click to unlike` : `Like ${p.displayName}`}
      className={`flex flex-1 flex-col items-center gap-1 px-2 ${busy ? 'opacity-70' : ''}`} style={{ color: '#17140F' }}>
      <span className="flex items-center gap-1.5 text-lg font-bold tabular-nums">
        <Heart className="h-5 w-5" fill={on ? '#D2392E' : 'none'} stroke="#D2392E" aria-hidden />{n}
      </span>
      <span className="text-xs text-muted">{on ? 'You like this' : n === 1 ? 'like' : 'likes'}</span>
    </button>
  );
}
