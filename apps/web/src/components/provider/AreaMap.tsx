import { useMemo } from 'react';
import { areaFrame } from '../../lib/mapFrames';

/** Static OpenStreetMap preview of a professional's approximate area (~1 km circle). Exact address is never shown. */
export function AreaMap({ lat, lng, height = 180 }: { lat: number; lng: number; height?: number }) {
  const srcDoc = useMemo(() => areaFrame(lat, lng), [lat, lng]);
  return <iframe title="Approximate area on map" srcDoc={srcDoc} loading="lazy" className="block w-full border-0" style={{ height }} />;
}
