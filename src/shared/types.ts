export type Language = 'uz' | 'ru' | 'en';

export interface District {
  id: number;
  name_uz: string;
  name_ru: string;
  name_en: string;
  latitude: number;
  longitude: number;
}

export interface Region {
  id: number;
  code: string;
  name_uz: string;
  name_ru: string;
  name_en: string;
  latitude: number;
  longitude: number;
  districts: District[];
}

export interface LocationsData {
  regions: Region[];
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitation: number;
  rain: number;
  snowfall: number;
  weatherCode: number;
  cloudCover: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  isDay: number;
  uvIndex: number | null;
  precipitationProbability: number | null;
  tempMin: number | null;
  tempMax: number | null;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitationProbability: number;
  precipitation: number;
  rain: number;
  snowfall: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  uvIndex: number | null;
  cloudCover: number;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  apparentTempMax: number;
  apparentTempMin: number;
  sunrise: string;
  sunset: string;
  daylightDurationSec: number;
  uvIndexMax: number | null;
  precipitationSum: number;
  rainSum: number;
  snowfallSum: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
  windGustsMax: number;
  windDirectionDominant: number;
  humidityMean: number | null;
}

export interface AirQualityData {
  time: string;
  usAqi: number | null;
  europeanAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  nitrogenDioxide: number | null;
}

export interface WeatherPayload {
  latitude: number;
  longitude: number;
  timezone: string;
  fetchedAt: string;
  isStale: boolean;
  cacheAgeMinutes: number;
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  airQuality: AirQualityData | null;
  airQualityAvailable: boolean;
}

export interface ClimateDay {
  date: string;
  tempMax: number;
  tempMin: number;
  tempMean: number;
  precipitationSum: number;
  windSpeedMax: number;
}

export interface ClimatePayload {
  latitude: number;
  longitude: number;
  referenceYear: number;
  startDate: string;
  endDate: string;
  days: ClimateDay[];
  summary: {
    avgTemp: number;
    maxTemp: number;
    minTemp: number;
    totalPrecip: number;
    avgWindMax: number;
    rainyDays: number;
  };
  fetchedAt: string;
  isStale: boolean;
}

export type NotificationMode = 'all' | 'morning_only' | 'evening_only' | 'critical_only' | 'paused';

export interface NotificationSettings {
  morningEnabled: boolean;
  eveningEnabled: boolean;
  rainAlert: boolean;
  snowAlert: boolean;
  windAlert: boolean;
  temperatureAlert: boolean;
  morningTime: string;
  eveningTime: string;
  mode: NotificationMode;
  timezone: string;
}

export interface FavoriteLocation {
  id: string;
  name: string;
  regionId: number | null;
  districtId: number | null;
  latitude: number;
  longitude: number;
}

export interface UserProfile {
  id: string;
  source: 'telegram' | 'web';
  telegramId: number | null;
  username: string | null;
  fullName: string;
  language: Language;
  regionId: number;
  districtId: number;
  latitude: number;
  longitude: number;
  timezone: string;
  createdAt: string;
  lastActiveAt: string;
  isBlocked: boolean;
  notifications: NotificationSettings;
  favorites: FavoriteLocation[];
}

export interface AdminUserRow {
  id: string;
  source: 'telegram' | 'web';
  telegramId: number | null;
  username: string | null;
  fullName: string;
  language: Language;
  regionName: string;
  districtName: string;
  notificationsActive: boolean;
  notificationMode: NotificationMode;
  favoritesCount: number;
  createdAt: string;
  lastActiveAt: string;
  isBlocked: boolean;
}

export interface NotificationLogEntry {
  id: string;
  userId: string;
  userLabel: string;
  notificationType: string;
  messagePreview: string;
  sentAt: string;
  status: 'sent' | 'failed' | 'blocked';
}

export interface ErrorLogEntry {
  id: string;
  scope: string;
  message: string;
  occurredAt: string;
}
