import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as Location from 'expo-location';
import { api, kv, setKv } from './api';

/** `auto` = detected on app open; a place the person picked themselves is never replaced automatically. */
export interface Place { label: string; city: string; lat: number; lng: number; pin?: string; auto?: boolean }
interface Ctx {
  place: Place | null;
  /** Coordinates used for queries; falls back to central Bengaluru until the user sets a location. */
  coords: { lat: number; lng: number };
  label: string;
  loaded: boolean;
  /** True while the app is finding the person's location on open. */
  detecting: boolean;
  setPlace: (p: Place) => Promise<void>;
  useCurrentLocation: () => Promise<Place>;
  setByPin: (pin: string) => Promise<Place>;
}
const LocCtx = createContext<Ctx | null>(null);
export const useLocation = () => {
  const v = useContext(LocCtx);
  if (!v) throw new Error('LocationProvider missing');
  return v;
};

export const CITIES: Place[] = [
  { label: 'Bengaluru', city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { label: 'Mumbai', city: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { label: 'Delhi', city: 'Delhi', lat: 28.6139, lng: 77.209 },
  { label: 'Hyderabad', city: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { label: 'Chennai', city: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { label: 'Pune', city: 'Pune', lat: 18.5204, lng: 73.8567 },
  { label: 'Kolkata', city: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { label: 'Ahmedabad', city: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { label: 'Jaipur', city: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { label: 'Kochi', city: 'Kochi', lat: 9.9312, lng: 76.2673 },
];
const DEFAULT = CITIES[0]!;

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [place, setPlaceState] = useState<Place | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [detecting, setDetecting] = useState(false);

  const setPlace = useCallback(async (p: Place) => {
    setPlaceState(p);
    await setKv('help.place', JSON.stringify(p));
  }, []);

  /** Coordinates -> "Area, City". Our server first (works on every phone), then the phone's own geocoder. */
  const placeName = useCallback(async (lat: number, lng: number): Promise<{ label: string | null; city: string }> => {
    try {
      const r = await api.discovery.reverseGeocode({ lat, lng });
      const city = r.city ?? '';
      const label = [r.locality, city].filter(Boolean).join(', ');
      if (label) return { label, city };
    } catch { /* fall through to the device geocoder */ }
    try {
      const [g] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      const city = g?.city ?? g?.subregion ?? '';
      const label = [g?.district ?? g?.name, city].filter(Boolean).join(', ');
      return { label: label || null, city };
    } catch { return { label: null, city: '' }; }
  }, []);

  /**
   * On app open (like Urban Company): find where the person is, without blocking the app.
   * Runs when there is no saved place or the saved one was itself detected. Asks for permission
   * only once; if refused, the app quietly stays on the default city until they choose one.
   */
  const detect = useCallback(async (saved: Place | null) => {
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) {
        if (!perm.canAskAgain || (await kv('help.locAsked'))) return;
        await setKv('help.locAsked', '1');
        perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) return;
      }
      setDetecting(true);
      const pos = (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const { latitude: lat, longitude: lng } = pos.coords;
      // Same spot as last time: keep the saved name, skip the lookup.
      if (saved && Math.abs(saved.lat - lat) < 0.003 && Math.abs(saved.lng - lng) < 0.003) return;
      const n = await placeName(lat, lng);
      const p: Place = { label: n.label ?? (saved?.label || 'Current location'), city: n.city, lat, lng, auto: true };
      setPlaceState((cur) => (cur && !cur.auto ? cur : p)); // never override a place picked meanwhile
      const raw = await kv('help.place');
      const cur = raw ? (JSON.parse(raw) as Place) : null;
      if (!cur || cur.auto) await setKv('help.place', JSON.stringify(p));
    } catch { /* stay on the saved place or default city */ } finally { setDetecting(false); }
  }, [placeName]);

  useEffect(() => {
    kv('help.place').then((raw) => {
      let saved: Place | null = null;
      if (raw) { try { saved = JSON.parse(raw) as Place; setPlaceState(saved); } catch { /* ignore */ } }
      setLoaded(true);
      if (!saved || saved.auto) void detect(saved);
    });
  }, [detect]);

  const useCurrentLocation = useCallback(async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) throw new Error('Location permission was not granted. Choose your city or enter a PIN code instead.');
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = pos.coords;
    const n = await placeName(lat, lng);
    const p: Place = { label: n.label ?? 'Current location', city: n.city, lat, lng };
    await setPlace(p);
    return p;
  }, [setPlace, placeName]);

  const setByPin = useCallback(async (pin: string) => {
    let at: { lat: number; lng: number } | null = null;
    try { at = await api.discovery.geocodePin(pin); } catch { /* try the device geocoder */ }
    if (!at) {
      try { const [r] = await Location.geocodeAsync(`${pin}, India`); if (r) at = { lat: r.latitude, lng: r.longitude }; } catch { /* not available */ }
    }
    if (!at) throw new Error('Could not find that PIN code. Check it, or choose a city.');
    const n = await placeName(at.lat, at.lng);
    const p: Place = { label: n.label ? `${n.label} ${pin}` : `PIN ${pin}`, city: n.city, lat: at.lat, lng: at.lng, pin };
    await setPlace(p);
    return p;
  }, [setPlace, placeName]);

  const value = useMemo<Ctx>(() => ({
    place, loaded, detecting, coords: place ? { lat: place.lat, lng: place.lng } : { lat: DEFAULT.lat, lng: DEFAULT.lng },
    label: place?.label ?? (detecting ? 'Finding your location…' : 'Set your location'), setPlace, useCurrentLocation, setByPin,
  }), [place, loaded, detecting, setPlace, useCurrentLocation, setByPin]);
  return <LocCtx.Provider value={value}>{children}</LocCtx.Provider>;
}
