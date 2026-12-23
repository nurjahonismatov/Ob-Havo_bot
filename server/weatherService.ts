import fs from 'fs';
import path from 'path';
import type {
  AirQualityData,
  ClimateDay,
  ClimatePayload,
  DailyPoint,
  District,
  HourlyPoint,
  LocationsData,
  Region,
  WeatherPayload,
} from '../src/shared/types.ts';
import { recordErrorLog } from './store.ts';

const LOCATIONS_PATH = path.resolve(process.cwd(), 'MeteoUZ', 'data', 'uzbekistan_locations.json');

let cachedLocations: LocationsData | null = null;

export function getLocations(): LocationsData {
  if (!cachedLocations) {
    const raw = fs.readFileSync(LOCATIONS_PATH, 'utf-8');
    cachedLocations = JSON.parse(raw) as LocationsData;
  }
  return cachedLocations;
}

export function findRegionAndDistrict(
  regionId?: number | null,
  districtId?: number | null,
): { region: Region | null; district: District | null } {
  const { regions } = getLocations();
  const region = regions.find((r) => r.id === regionId) ?? null;
  if (districtId != null) {
    for (const r of regions) {
      const d = r.districts.find((dist) => dist.id === districtId);
      if (d) return { region: r, district: d };
    }
  }
  return { region, district: region?.districts[0] ?? null };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestLocation(lat: number, lon: number): {
  region: Region;
  district: District;
  distanceKm: number;
} {
  const { regions } = getLocations();
  let bestRegion = regions[0];
  let bestDistrict = regions[0].districts[0];
  let bestDist = Infinity;

  for (const r of regions) {
    for (const d of r.districts) {
      const km = haversineKm(lat, lon, d.latitude, d.longitude);
      if (km < bestDist) {
        bestDist = km;
        bestRegion = r;
        bestDistrict = d;
      }
    }
  }

  return {
    region: bestRegion,
    district: bestDistrict,
    distanceKm: Math.round(bestDist * 10) / 10,
  };
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const WEATHER_TTL_MS = 12 * 60 * 1000; // 12 minutes cache
const CLIMATE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours cache

const weatherCache = new Map<string, CacheEntry<WeatherPayload>>();
const climateCache = new Map<string, CacheEntry<ClimatePayload>>();

function coordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getWeatherForCoords(lat: number, lon: number): Promise<WeatherPayload> {
  const key = coordKey(lat, lon);
  const now = Date.now();
  const cached = weatherCache.get(key);

  if (cached && now - cached.timestamp < WEATHER_TTL_MS) {
    return {
      ...cached.data,
      isStale: false,
      cacheAgeMinutes: Math.floor((now - cached.timestamp) / 60000),
    };
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lon.toFixed(4))}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,rain,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,rain_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,relative_humidity_2m_mean` +
    `&timezone=Asia%2FTashkent&forecast_days=14`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lon.toFixed(4))}` +
    `&current=us_aqi,european_aqi,pm10,pm2_5,ozone,nitrogen_dioxide` +
    `&timezone=Asia%2FTashkent`;

  try {
    const [forecastJson, aqResult] = await Promise.all([
      fetchJsonWithTimeout(forecastUrl, 12000),
      fetchJsonWithTimeout(aqUrl, 8000).catch((err) => {
        recordErrorLog('air-quality-api', err instanceof Error ? err.message : String(err));
        return null;
      }),
    ]);

    const c = forecastJson.current;
    const h = forecastJson.hourly;
    const d = forecastJson.daily;

    const currentTimeStr = String(c.time ?? '');
    const hourlyTimes: string[] = Array.isArray(h?.time) ? h.time : [];

    // Find current hour index so 48h hourly starts from now
    const currentHourPrefix = currentTimeStr.slice(0, 13);
    let startIdx = hourlyTimes.findIndex((t) => t.startsWith(currentHourPrefix));
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyPoint[] = hourlyTimes.slice(startIdx, startIdx + 48).map((t, offset) => {
      const i = startIdx + offset;
      return {
        time: t,
        temperature: Number(h.temperature_2m?.[i] ?? 0),
        apparentTemperature: Number(h.apparent_temperature?.[i] ?? 0),
        humidity: Number(h.relative_humidity_2m?.[i] ?? 0),
        precipitationProbability: Number(h.precipitation_probability?.[i] ?? 0),
        precipitation: Number(h.precipitation?.[i] ?? 0),
        rain: Number(h.rain?.[i] ?? 0),
        snowfall: Number(h.snowfall?.[i] ?? 0),
        weatherCode: Number(h.weather_code?.[i] ?? 0),
        windSpeed: Number(h.wind_speed_10m?.[i] ?? 0),
        windDirection: Number(h.wind_direction_10m?.[i] ?? 0),
        windGusts: Number(h.wind_gusts_10m?.[i] ?? 0),
        uvIndex: h.uv_index?.[i] != null ? Number(h.uv_index[i]) : null,
        cloudCover: Number(h.cloud_cover?.[i] ?? 0),
      };
    });

    const dailyTimes: string[] = Array.isArray(d?.time) ? d.time : [];
    const daily: DailyPoint[] = dailyTimes.map((dateStr, i) => ({
      date: dateStr,
      weatherCode: Number(d.weather_code?.[i] ?? 0),
      tempMax: Number(d.temperature_2m_max?.[i] ?? 0),
      tempMin: Number(d.temperature_2m_min?.[i] ?? 0),
      apparentTempMax: Number(d.apparent_temperature_max?.[i] ?? 0),
      apparentTempMin: Number(d.apparent_temperature_min?.[i] ?? 0),
      sunrise: String(d.sunrise?.[i] ?? ''),
      sunset: String(d.sunset?.[i] ?? ''),
      daylightDurationSec: Number(d.daylight_duration?.[i] ?? 0),
      uvIndexMax: d.uv_index_max?.[i] != null ? Number(d.uv_index_max[i]) : null,
      precipitationSum: Number(d.precipitation_sum?.[i] ?? 0),
      rainSum: Number(d.rain_sum?.[i] ?? 0),
      snowfallSum: Number(d.snowfall_sum?.[i] ?? 0),
      precipitationProbabilityMax: Number(d.precipitation_probability_max?.[i] ?? 0),
      windSpeedMax: Number(d.wind_speed_10m_max?.[i] ?? 0),
      windGustsMax: Number(d.wind_gusts_10m_max?.[i] ?? 0),
      windDirectionDominant: Number(d.wind_direction_10m_dominant?.[i] ?? 0),
      humidityMean: d.relative_humidity_2m_mean?.[i] != null ? Number(d.relative_humidity_2m_mean[i]) : null,
    }));

    let airQuality: AirQualityData | null = null;
    if (aqResult?.current) {
      const ac = aqResult.current;
      airQuality = {
        time: String(ac.time ?? ''),
        usAqi: ac.us_aqi != null ? Number(ac.us_aqi) : null,
        europeanAqi: ac.european_aqi != null ? Number(ac.european_aqi) : null,
        pm25: ac.pm2_5 != null ? Number(ac.pm2_5) : null,
        pm10: ac.pm10 != null ? Number(ac.pm10) : null,
        ozone: ac.ozone != null ? Number(ac.ozone) : null,
        nitrogenDioxide: ac.nitrogen_dioxide != null ? Number(ac.nitrogen_dioxide) : null,
      };
    }

    const payload: WeatherPayload = {
      latitude: Number(forecastJson.latitude ?? lat),
      longitude: Number(forecastJson.longitude ?? lon),
      timezone: String(forecastJson.timezone ?? 'Asia/Tashkent'),
      fetchedAt: new Date().toISOString(),
      isStale: false,
      cacheAgeMinutes: 0,
      current: {
        time: currentTimeStr,
        temperature: Number(c.temperature_2m ?? 0),
        apparentTemperature: Number(c.apparent_temperature ?? 0),
        humidity: Number(c.relative_humidity_2m ?? 0),
        precipitation: Number(c.precipitation ?? 0),
        rain: Number(c.rain ?? 0),
        snowfall: Number(c.snowfall ?? 0),
        weatherCode: Number(c.weather_code ?? 0),
        cloudCover: Number(c.cloud_cover ?? 0),
        pressure: Number(c.surface_pressure ?? 0),
        windSpeed: Number(c.wind_speed_10m ?? 0),
        windDirection: Number(c.wind_direction_10m ?? 0),
        windGusts: Number(c.wind_gusts_10m ?? 0),
        isDay: Number(c.is_day ?? 1),
        uvIndex: hourly[0]?.uvIndex ?? null,
        precipitationProbability: hourly[0]?.precipitationProbability ?? daily[0]?.precipitationProbabilityMax ?? null,
        tempMin: daily[0]?.tempMin ?? null,
        tempMax: daily[0]?.tempMax ?? null,
      },
      hourly,
      daily,
      airQuality,
      airQualityAvailable: airQuality !== null && airQuality.usAqi !== null,
    };

    weatherCache.set(key, { data: payload, timestamp: now });
    return payload;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    recordErrorLog('open-meteo-forecast', msg);
    if (cached) {
      return {
        ...cached.data,
        isStale: true,
        cacheAgeMinutes: Math.max(1, Math.floor((now - cached.timestamp) / 60000)),
      };
    }
    throw new Error(`Open-Meteo API error: ${msg}`);
  }
}

export async function getClimateBaselineForCoords(lat: number, lon: number): Promise<ClimatePayload> {
  const key = coordKey(lat, lon);
  const now = Date.now();
  const cached = climateCache.get(key);
  if (cached && now - cached.timestamp < CLIMATE_TTL_MS) {
    return { ...cached.data, isStale: false };
  }

  // Last year's same 30-day calendar window from Open-Meteo Archive API
  const today = new Date();
  const referenceYear = today.getUTCFullYear() - 1;
  const startDateObj = new Date(Date.UTC(referenceYear, today.getUTCMonth(), today.getUTCDate()));
  const endDateObj = new Date(startDateObj.getTime() + 29 * 86400000);
  const fmt = (dt: Date) => dt.toISOString().slice(0, 10);
  const startDate = fmt(startDateObj);
  const endDate = fmt(endDateObj);

  const url =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lon.toFixed(4))}` +
    `&start_date=${startDate}&end_date=${endDate}` +
    `&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max` +
    `&timezone=Asia%2FTashkent`;

  try {
    const json = await fetchJsonWithTimeout(url, 12000);
    const d = json.daily;
    const dates: string[] = Array.isArray(d?.time) ? d.time : [];
    const days: ClimateDay[] = dates.map((dateStr, i) => ({
      date: dateStr,
      tempMax: Number(d.temperature_2m_max?.[i] ?? 0),
      tempMin: Number(d.temperature_2m_min?.[i] ?? 0),
      tempMean: Number(d.temperature_2m_mean?.[i] ?? 0),
      precipitationSum: Number(d.precipitation_sum?.[i] ?? 0),
      windSpeedMax: Number(d.wind_speed_10m_max?.[i] ?? 0),
    }));

    const avgTemp = days.length ? days.reduce((s, x) => s + x.tempMean, 0) / days.length : 0;
    const maxTemp = days.length ? Math.max(...days.map((x) => x.tempMax)) : 0;
    const minTemp = days.length ? Math.min(...days.map((x) => x.tempMin)) : 0;
    const totalPrecip = days.reduce((s, x) => s + x.precipitationSum, 0);
    const avgWindMax = days.length ? days.reduce((s, x) => s + x.windSpeedMax, 0) / days.length : 0;
    const rainyDays = days.filter((x) => x.precipitationSum >= 0.5).length;

    const payload: ClimatePayload = {
      latitude: lat,
      longitude: lon,
      referenceYear,
      startDate,
      endDate,
      days,
      summary: {
        avgTemp: Math.round(avgTemp * 10) / 10,
        maxTemp: Math.round(maxTemp * 10) / 10,
        minTemp: Math.round(minTemp * 10) / 10,
        totalPrecip: Math.round(totalPrecip * 10) / 10,
        avgWindMax: Math.round(avgWindMax * 10) / 10,
        rainyDays,
      },
      fetchedAt: new Date().toISOString(),
      isStale: false,
    };

    climateCache.set(key, { data: payload, timestamp: now });
    return payload;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    recordErrorLog('open-meteo-archive', msg);
    if (cached) {
      return { ...cached.data, isStale: true };
    }
    throw new Error(`Open-Meteo Archive API error: ${msg}`);
  }
}

export async function pingApiHealth() {
  const startWeather = Date.now();
  let forecastOk = false;
  let forecastMs = 0;
  let forecastError: string | null = null;
  try {
    await fetchJsonWithTimeout(
      'https://api.open-meteo.com/v1/forecast?latitude=41.3111&longitude=69.2797&current=temperature_2m',
      6000,
    );
    forecastOk = true;
    forecastMs = Date.now() - startWeather;
  } catch (e) {
    forecastError = e instanceof Error ? e.message : String(e);
    forecastMs = Date.now() - startWeather;
  }

  const startAq = Date.now();
  let aqOk = false;
  let aqMs = 0;
  let aqError: string | null = null;
  try {
    await fetchJsonWithTimeout(
      'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=41.3111&longitude=69.2797&current=us_aqi',
      6000,
    );
    aqOk = true;
    aqMs = Date.now() - startAq;
  } catch (e) {
    aqError = e instanceof Error ? e.message : String(e);
    aqMs = Date.now() - startAq;
  }

  return {
    forecast: { ok: forecastOk, latencyMs: forecastMs, error: forecastError },
    airQuality: { ok: aqOk, latencyMs: aqMs, error: aqError },
    cacheEntries: weatherCache.size,
    climateCacheEntries: climateCache.size,
  };
}
