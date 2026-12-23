import { get, nowIso, run } from "./db";
import type { WeatherInfo } from "./types";
import { seasonForDate } from "./catalog";

const CODE_MAP: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Rain showers",
  81: "Rain showers",
  82: "Violent rain showers",
  85: "Snow showers",
  86: "Snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with hail",
};

function conditionFromCode(code: number): string {
  return CODE_MAP[code] ?? "Mixed conditions";
}

export function isRainCode(code: number): boolean {
  return [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code);
}

const CACHE_MS = 30 * 60 * 1000;
const GEO_CACHE_MS = 24 * 60 * 60 * 1000;

type GeoResult = { name: string; latitude: number; longitude: number; country?: string; admin1?: string };

async function geocode(city: string): Promise<GeoResult> {
  const key = `geo:${city.trim().toLowerCase()}`;
  const cached = get<{ data: string; fetched_at: string }>("SELECT data, fetched_at FROM weather_cache WHERE location_key = ?", key);
  if (cached && Date.now() - Date.parse(cached.fetched_at) < GEO_CACHE_MS) {
    return JSON.parse(cached.data) as GeoResult;
  }
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.trim())}&count=1&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("Location lookup failed.");
  const data = (await res.json()) as { results?: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }[] };
  const hit = data.results?.[0];
  if (!hit) throw new Error(`We could not find the city “${city}”. Try a nearby larger city.`);
  const geo: GeoResult = { name: hit.name, latitude: hit.latitude, longitude: hit.longitude, country: hit.country, admin1: hit.admin1 };
  run(
    "INSERT INTO weather_cache (location_key, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(location_key) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at",
    key,
    JSON.stringify(geo),
    nowIso(),
  );
  return geo;
}

export async function getWeather(opts: { city?: string; latitude?: number; longitude?: number; label?: string }): Promise<WeatherInfo> {
  let lat: number, lon: number, label: string;
  if (typeof opts.latitude === "number" && typeof opts.longitude === "number") {
    lat = opts.latitude;
    lon = opts.longitude;
    label = opts.label || "your location";
  } else if (opts.city && opts.city.trim()) {
    const geo = await geocode(opts.city);
    lat = geo.latitude;
    lon = geo.longitude;
    label = [geo.name, geo.admin1, geo.country].filter(Boolean).join(", ");
  } else {
    throw new Error("Choose a city in your profile or share your location to get live weather.");
  }

  const key = `weather:${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = get<{ data: string; fetched_at: string }>("SELECT data, fetched_at FROM weather_cache WHERE location_key = ?", key);
  if (cached && Date.now() - Date.parse(cached.fetched_at) < CACHE_MS) {
    return JSON.parse(cached.data) as WeatherInfo;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("The weather service is not reachable right now.");
  const data = (await res.json()) as {
    current?: { temperature_2m: number; apparent_temperature?: number; precipitation?: number; weather_code?: number };
    daily?: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[]; weather_code: number[] };
  };
  if (!data.current || typeof data.current.temperature_2m !== "number") {
    throw new Error("The weather service returned no current conditions.");
  }
  const code = data.current.weather_code ?? 0;
  const daily = data.daily
    ? data.daily.time.map((date, i) => ({
        date,
        min: Math.round(data.daily!.temperature_2m_min[i]),
        max: Math.round(data.daily!.temperature_2m_max[i]),
        rainChance: data.daily!.precipitation_probability_max[i] ?? 0,
        condition: conditionFromCode(data.daily!.weather_code[i] ?? 0),
      }))
    : undefined;

  const info: WeatherInfo = {
    location: label,
    latitude: lat,
    longitude: lon,
    temperature: data.current.temperature_2m,
    feelsLike: data.current.apparent_temperature ?? null,
    precipitation: data.current.precipitation ?? 0,
    precipitationProbability: daily?.[0]?.rainChance ?? 0,
    condition: conditionFromCode(code),
    code,
    isRain: isRainCode(code),
    season: seasonForDate(),
    daily,
    fetchedAt: nowIso(),
  };
  run(
    "INSERT INTO weather_cache (location_key, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(location_key) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at",
    key,
    JSON.stringify(info),
    nowIso(),
  );
  return info;
}
