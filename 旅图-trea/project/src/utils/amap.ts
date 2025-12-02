const AMAP_BASE = 'https://restapi.amap.com';

const getKey = (): string | undefined => {
  const key = import.meta.env.VITE_AMAP_KEY as string | undefined;
  return key;
};

const buildQuery = (params: Record<string, string | number | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');

async function amapGet<T>(path: string, params: Record<string, any>): Promise<T | null> {
  const key = getKey();
  if (!key) {
    console.warn('AMap key not found: set VITE_AMAP_KEY in .env');
    return null;
  }
  const query = buildQuery({ ...params, key });
  const url = `${AMAP_BASE}${path}?${query}`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error('AMap request failed', res.status, res.statusText);
    return null;
  }
  try {
    const json = await res.json();
    return json as T;
  } catch (e) {
    console.error('AMap response parse error', e);
    return null;
  }
}

export interface GeocodeResult {
  formatted_address?: string;
  location?: { lng: number; lat: number };
}

export async function geocodeAddress(address: string, city?: string): Promise<GeocodeResult | null> {
  const json = await amapGet<{ geocodes?: Array<{ formatted_address?: string; location?: string }> }>(
    '/v3/geocode/geo',
    { address, city }
  );
  const g = json?.geocodes?.[0];
  if (!g) return null;
  const loc = (g.location || '').split(',');
  const lng = Number(loc[0]);
  const lat = Number(loc[1]);
  return {
    formatted_address: g.formatted_address,
    location: Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : undefined,
  };
}

export interface DistrictResult {
  adcode?: string;
  name?: string;
}

export async function getDistrictAdcode(keywords: string): Promise<string | null> {
  const json = await amapGet<{ districts?: Array<{ adcode?: string; name?: string }> }>(
    '/v3/config/district',
    { keywords, subdistrict: 0 }
  );
  const d = json?.districts?.[0];
  return d?.adcode || null;
}

export interface WeatherBaseInfo {
  province?: string;
  city?: string;
  adcode?: string;
  weather?: string;
  temperature?: string; // 摄氏度
  winddirection?: string;
  windpower?: string;
  humidity?: string;
  reporttime?: string;
}

export async function getWeather(cityOrAdcode: string, extensions: 'base' | 'all' = 'base'): Promise<WeatherBaseInfo | null> {
  const json = await amapGet<{ lives?: WeatherBaseInfo[]; forecasts?: any[] }>(
    '/v3/weather/weatherInfo',
    { city: cityOrAdcode, extensions }
  );
  const info = extensions === 'base' ? json?.lives?.[0] : (json?.forecasts?.[0] as WeatherBaseInfo);
  return info || null;
}

export interface RouteSummary {
  distance?: number; // meters
  duration?: number; // seconds
}

export async function directionDriving(origin: { lng: number; lat: number }, destination: { lng: number; lat: number }): Promise<RouteSummary | null> {
  const json = await amapGet<{ route?: { paths?: Array<{ distance?: string; duration?: string }> } }>(
    '/v3/direction/driving',
    { origin: `${origin.lng},${origin.lat}`, destination: `${destination.lng},${destination.lat}` }
  );
  const p = json?.route?.paths?.[0];
  if (!p) return null;
  return { distance: Number(p.distance || '0'), duration: Number(p.duration || '0') };
}

export async function directionWalking(origin: { lng: number; lat: number }, destination: { lng: number; lat: number }): Promise<RouteSummary | null> {
  const json = await amapGet<{ route?: { paths?: Array<{ distance?: string; duration?: string }> } }>(
    '/v3/direction/walking',
    { origin: `${origin.lng},${origin.lat}`, destination: `${destination.lng},${destination.lat}` }
  );
  const p = json?.route?.paths?.[0];
  if (!p) return null;
  return { distance: Number(p.distance || '0'), duration: Number(p.duration || '0') };
}

export async function reverseGeocode(location: { lng: number; lat: number }): Promise<string | null> {
  const json = await amapGet<{ regeocode?: { formatted_address?: string } }>(
    '/v3/geocode/regeo',
    { location: `${location.lng},${location.lat}` }
  );
  return json?.regeocode?.formatted_address || null;
}

export function formatDistance(m?: number): string {
  if (!m || m <= 0) return '—';
  if (m < 1000) return `${Math.round(m)}米`;
  return `${(m / 1000).toFixed(1)}公里`;
}

export function formatDuration(s?: number): string {
  if (!s || s <= 0) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0) return `${h}小时${m}分钟`;
  return `${m}分钟`;
}