import { useEffect, useMemo, useRef } from 'react';
import { pickerFrame } from '../../lib/mapFrames';

export interface LatLng { lat: number; lng: number }
interface Props {
  value: LatLng;
  radiusKm?: number;
  onChange: (p: LatLng) => void;
  height?: number;
}

export function MapPicker({ value, radiusKm = 0, onChange, height = 240 }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  // Build the page once; push later coordinate/radius changes in via postMessage so the map doesn't reload.
  const srcDoc = useMemo(() => pickerFrame(value, radiusKm), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (ref.current && e.source !== ref.current.contentWindow) return;
      try {
        const m = JSON.parse(typeof e.data === 'string' ? e.data : '{}') as { type: string; lat: number; lng: number };
        if (m.type === 'pick') onChange({ lat: m.lat, lng: m.lng });
      } catch { /* ignore */ }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onChange]);
  // When the parent sets coordinates (e.g. "Use my location" or city pick), move the pin.
  useEffect(() => {
    if (value.lat && value.lng) ref.current?.contentWindow?.postMessage(JSON.stringify({ type: 'set', lat: value.lat, lng: value.lng }), '*');
  }, [value.lat, value.lng]);
  return (
    <div className="overflow-hidden rounded-xl border border-border" style={{ height }}>
      <iframe ref={ref} srcDoc={srcDoc} title="Choose location on map" className="h-full w-full border-0" />
    </div>
  );
}
