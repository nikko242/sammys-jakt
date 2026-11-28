import type { LatLon } from './model';

const EARTH_R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.sqrt(h));
}

/** Kompassriktning från a till b i grader (0 = norr). */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export interface Fix {
  pos: LatLon;
  accuracyM: number;
  at: number;
}

interface Listener {
  onFix: (fix: Fix) => void;
  onError?: (message: string) => void;
}

const listeners = new Set<Listener>();
let watchId: number | null = null;
let lastFix: Fix | null = null;

/** En gemensam GPS-bevakning som startar vid första prenumeranten och stoppar vid sista. */
export function subscribeGps(onFix: Listener['onFix'], onError?: Listener['onError']): () => void {
  const listener: Listener = { onFix, onError };
  listeners.add(listener);
  // Senaste positionen direkt, men asynkront så att prenumeranten hinner bli klar med sin uppstart.
  const recent = lastFix && Date.now() - lastFix.at < 10_000 ? lastFix : null;
  if (recent) queueMicrotask(() => listeners.has(listener) && onFix(recent));

  if (watchId === null) {
    if (!('geolocation' in navigator)) {
      onError?.('GPS saknas i webbläsaren.');
    } else {
      watchId = navigator.geolocation.watchPosition(
        (p) => {
          const fix: Fix = {
            pos: { lat: p.coords.latitude, lon: p.coords.longitude },
            accuracyM: p.coords.accuracy,
            at: Date.now(),
          };
          lastFix = fix;
          listeners.forEach((l) => l.onFix(fix));
        },
        (err) => listeners.forEach((l) => l.onError?.(err.message)),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
      );
    }
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
  };
}

/** Telefonens kompassriktning (0 = norr), i stående läge. */
export function subscribeHeading(onHeading: (deg: number) => void): () => void {
  const handler = (e: Event) => {
    const alpha = (e as DeviceOrientationEvent).alpha;
    if (alpha !== null) onHeading((360 - alpha) % 360);
  };
  window.addEventListener('deviceorientationabsolute', handler);
  return () => window.removeEventListener('deviceorientationabsolute', handler);
}
