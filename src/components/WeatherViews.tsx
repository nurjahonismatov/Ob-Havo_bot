import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Droplets,
  Gauge,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import type { ClimatePayload, Language, WeatherPayload } from '../shared/types.ts';
import { UI_COPY } from '../shared/i18n.ts';
import {
  aqiLevel,
  compassDirection,
  formatDuration,
  formatShortDate,
  formatWeekday,
  uvLevel,
  weatherInfo,
  windSafetyAdvisory,
} from '../shared/weatherMeta.ts';

export type WeatherSubTab = 'overview' | 'hourly' | 'daily' | 'monthly' | 'precip' | 'wind' | 'sun' | 'aqi';

interface WeatherViewsProps {
  weather: WeatherPayload;
  climate: ClimatePayload | null;
  climateLoading: boolean;
  onRequestClimate: () => void;
  activeTab: WeatherSubTab;
  onChangeTab: (tab: WeatherSubTab) => void;
  lang: Language;
  placeName: string;
}

function WindCompass({ deg, speed, lang }: { deg: number; speed: number; lang: Language }) {
  const dirLabel = compassDirection(deg, lang);
  return (
    <div className="flex flex-col items-center justify-center p-4">
      <svg viewBox="0 0 180 180" className="h-44 w-44">
        <circle cx="90" cy="90" r="78" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
        <circle cx="90" cy="90" r="56" fill="none" stroke="#e2e8f0" strokeDasharray="3 3" strokeWidth="1" />
        <text x="90" y="24" textAnchor="middle" className="fill-slate-600 text-[11px] font-semibold">N</text>
        <text x="90" y="164" textAnchor="middle" className="fill-slate-500 text-[11px] font-medium">S</text>
        <text x="160" y="94" textAnchor="middle" className="fill-slate-500 text-[11px] font-medium">E</text>
        <text x="20" y="94" textAnchor="middle" className="fill-slate-500 text-[11px] font-medium">W</text>
        <g transform={`rotate(${deg}, 90, 90)`}>
          <polygon points="90,34 83,90 90,82 97,90" fill="#0284c7" />
          <polygon points="90,146 85,94 90,100 95,94" fill="#94a3b8" />
        </g>
        <circle cx="90" cy="90" r="5" fill="#0f172a" />
      </svg>
      <div className="mt-2 text-center">
        <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
          {Math.round(speed)} km/s
        </div>
        <div className="text-xs text-slate-500">
          {dirLabel} · {Math.round(deg)}°
        </div>
      </div>
    </div>
  );
}

export function WeatherViews({
  weather,
  climate,
  climateLoading,
  onRequestClimate,
  activeTab,
  onChangeTab,
  lang,
  placeName,
}: WeatherViewsProps) {
  const t = UI_COPY[lang];
  const [expandedDay, setExpandedDay] = useState<string | null>(weather.daily[0]?.date ?? null);
  const [hourlySpan, setHourlySpan] = useState<24 | 48>(24);

  useEffect(() => {
    if (activeTab === 'monthly' && !climate && !climateLoading) {
      onRequestClimate();
    }
  }, [activeTab, climate, climateLoading, onRequestClimate]);

  const c = weather.current;
  const d0 = weather.daily[0];
  const Tabs: Array<{ key: WeatherSubTab; label: string }> = [
    { key: 'overview', label: t.tabOverview },
    { key: 'hourly', label: t.tabHourly },
    { key: 'daily', label: t.tabDaily },
    { key: 'monthly', label: t.tabMonthly },
    { key: 'precip', label: t.tabPrecip },
    { key: 'wind', label: t.tabWind },
    { key: 'sun', label: t.tabSun },
    { key: 'aqi', label: t.tabAqi },
  ];

  const hourlyChartData = weather.hourly.slice(0, hourlySpan).map((h) => ({
    label: h.time.slice(11, 16),
    fullTime: `${h.time.slice(5, 10)} ${h.time.slice(11, 16)}`,
    temp: Math.round(h.temperature * 10) / 10,
    precipProb: h.precipitationProbability,
    precipMm: h.precipitation,
    wind: Math.round(h.windSpeed * 10) / 10,
    gust: Math.round(h.windGusts * 10) / 10,
    humidity: h.humidity,
    uv: h.uvIndex,
    weatherCode: h.weatherCode,
  }));

  const dailyChartData = weather.daily.map((d) => ({
    label: formatShortDate(d.date, lang),
    high: Math.round(d.tempMax * 10) / 10,
    low: Math.round(d.tempMin * 10) / 10,
    precip: d.precipitationSum,
  }));

  const tempRangeMin = Math.min(...weather.daily.map((d) => d.tempMin));
  const tempRangeMax = Math.max(...weather.daily.map((d) => d.tempMax));
  const tempSpan = Math.max(1, tempRangeMax - tempRangeMin);

  const aqi = weather.airQuality;
  const aqiMeta = aqiLevel(aqi?.usAqi ?? null, lang);
  const windAdv = windSafetyAdvisory(c.windSpeed, c.windGusts, lang);

  // Compute live countdown to next sunrise
  const nextSunriseCountdown = (() => {
    const nowMs = Date.now();
    const candidates = [weather.daily[0]?.sunrise, weather.daily[1]?.sunrise].filter(Boolean) as string[];
    for (const s of candidates) {
      const targetMs = new Date(`${s}+05:00`).getTime();
      if (targetMs > nowMs) {
        return formatDuration((targetMs - nowMs) / 1000);
      }
    }
    return '—';
  })();

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-px">
        {Tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => onChangeTab(tab.key)}
              className={`relative shrink-0 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active ? 'text-sky-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
              {active && <span className="absolute right-2 bottom-0 left-2 h-0.5 rounded-full bg-sky-600" />}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: t.feelsLike, val: `${Math.round(c.apparentTemperature)}°C` },
              { label: t.humidity, val: `${Math.round(c.humidity)}%` },
              { label: t.wind, val: `${Math.round(c.windSpeed)} km/s` },
              { label: t.pressure, val: `${Math.round(c.pressure)} hPa` },
              { label: t.precipProb, val: `${c.precipitationProbability ?? 0}%` },
              { label: t.cloudCover, val: `${Math.round(c.cloudCover)}%` },
            ].map((item) => (
              <div key={item.label} className="bg-white px-4 py-3.5">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{item.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {t.tabHourly} (24h)
                </h3>
                <button
                  onClick={() => onChangeTab('hourly')}
                  className="text-xs font-medium text-sky-600 hover:text-sky-700"
                >
                  {lang === 'ru' ? 'Подробнее' : lang === 'en' ? 'View all' : 'Batafsil'}
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyChartData.slice(0, 24)} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={3} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="°" />
                    <Tooltip
                      contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                      formatter={(value: any) => [`${value}°C`, lang === 'ru' ? 'Темп.' : lang === 'en' ? 'Temp' : 'Harorat']}
                    />
                    <Area type="monotone" dataKey="temp" stroke="#0284c7" strokeWidth={2.2} fill="url(#tempFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {lang === 'ru' ? 'Ближайшие 7 дней' : lang === 'en' ? 'Next 7 days' : 'Yaqin 7 kun'}
                </h3>
                <button
                  onClick={() => onChangeTab('daily')}
                  className="text-xs font-medium text-sky-600 hover:text-sky-700"
                >
                  {lang === 'ru' ? '14 дней' : lang === 'en' ? '14 days' : '14 kun'}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {weather.daily.slice(0, 7).map((d, idx) => {
                  const info = weatherInfo(d.weatherCode, lang);
                  const leftPct = ((d.tempMin - tempRangeMin) / tempSpan) * 100;
                  const widthPct = Math.max(8, ((d.tempMax - d.tempMin) / tempSpan) * 100);
                  return (
                    <div key={d.date} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="w-16 shrink-0 font-medium text-slate-700">
                        {idx === 0 ? (lang === 'ru' ? 'Сегодня' : lang === 'en' ? 'Today' : 'Bugun') : formatWeekday(d.date, lang)}
                      </span>
                      <span className="w-6 text-center text-base" title={info.label}>{info.emoji}</span>
                      <span className="w-10 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {Math.round(d.tempMin)}°
                      </span>
                      <div className="relative h-1.5 flex-1 rounded-full bg-slate-100">
                        <div
                          className="absolute top-0 bottom-0 rounded-full bg-sky-500"
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="w-10 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {Math.round(d.tempMax)}°
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <button
              onClick={() => onChangeTab('sun')}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-300"
            >
              <div>
                <div className="text-xs text-slate-500">{t.sunrise} / {t.sunset}</div>
                <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {d0?.sunrise?.slice(11, 16) ?? '—'} · {d0?.sunset?.slice(11, 16) ?? '—'}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {t.uvIndex}: {d0?.uvIndexMax ?? '—'} ({uvLevel(d0?.uvIndexMax ?? null, lang)})
                </div>
              </div>
              <Sun className="h-6 w-6 text-amber-500" />
            </button>

            <button
              onClick={() => onChangeTab('wind')}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-300"
            >
              <div>
                <div className="text-xs text-slate-500">{t.wind}</div>
                <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {Math.round(c.windSpeed)} km/s · {compassDirection(c.windDirection, lang)}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {t.gusts}: {Math.round(c.windGusts)} km/s
                </div>
              </div>
              <Wind className="h-6 w-6 text-sky-600" />
            </button>

            <button
              onClick={() => onChangeTab('aqi')}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-300"
            >
              <div>
                <div className="text-xs text-slate-500">{t.tabAqi}</div>
                <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {aqi?.usAqi != null ? `US AQI ${aqi.usAqi}` : '—'}
                </div>
                <div className={`mt-0.5 text-xs font-medium ${aqiMeta.colorClass}`}>
                  {aqiMeta.dot} {aqiMeta.label}
                </div>
              </div>
              <Gauge className="h-6 w-6 text-slate-500" />
            </button>
          </div>
        </div>
      )}

      {/* HOURLY */}
      {activeTab === 'hourly' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              {placeName} — {t.tabHourly}
            </h3>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[24, 48].map((span) => (
                <button
                  key={span}
                  onClick={() => setHourlySpan(span as 24 | 48)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    hourlySpan === span ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {span}h
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlyChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hourlyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={hourlySpan === 24 ? 2 : 5} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="°" />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="temp" name="°C" stroke="#0284c7" strokeWidth={2.2} fill="url(#hourlyGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{lang === 'ru' ? 'Время' : lang === 'en' ? 'Time' : 'Vaqt'}</th>
                    <th className="px-4 py-2.5 font-medium">{lang === 'ru' ? 'Состояние' : lang === 'en' ? 'Condition' : 'Holat'}</th>
                    <th className="px-4 py-2.5 text-right font-medium">°C</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t.precipProb}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t.wind}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t.humidity}</th>
                    <th className="px-4 py-2.5 text-right font-medium">UV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {weather.hourly.slice(0, hourlySpan).map((h) => {
                    const info = weatherInfo(h.weatherCode, lang);
                    return (
                      <tr key={h.time} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                          {h.time.slice(5, 10)} {h.time.slice(11, 16)}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          <span className="mr-1.5">{info.emoji}</span>
                          <span className="text-xs">{info.label}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {Math.round(h.temperature)}°
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-sky-700 tabular-nums">
                          {h.precipitationProbability}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {Math.round(h.windSpeed)} km/s
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {h.humidity}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {h.uvIndex != null ? h.uvIndex.toFixed(1) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DAILY 14-DAY */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-base font-semibold text-slate-900">
              {placeName} — {t.tabDaily}
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="°" />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="high" name="Max °C" stroke="#0284c7" strokeWidth={2} fill="#e0f2fe" fillOpacity={0.5} />
                  <Area type="monotone" dataKey="low" name="Min °C" stroke="#64748b" strokeWidth={1.8} strokeDasharray="4 4" fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {weather.daily.map((d) => {
              const info = weatherInfo(d.weatherCode, lang);
              const isOpen = expandedDay === d.date;
              return (
                <div key={d.date}>
                  <button
                    onClick={() => setExpandedDay(isOpen ? null : d.date)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-24 shrink-0 text-sm font-medium text-slate-900">
                        {formatShortDate(d.date, lang)}
                        <span className="ml-1.5 text-xs font-normal text-slate-500">{formatWeekday(d.date, lang)}</span>
                      </span>
                      <span className="text-lg">{info.emoji}</span>
                      <span className="hidden truncate text-xs text-slate-600 sm:inline">{info.label}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="hidden font-mono text-xs text-sky-700 tabular-nums md:inline">
                        {d.precipitationProbabilityMax}%
                      </span>
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {Math.round(d.tempMax)}° <span className="font-normal text-slate-500">/ {Math.round(d.tempMin)}°</span>
                      </span>
                      {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="grid grid-cols-2 gap-4 bg-slate-50/70 px-5 py-4 text-xs sm:grid-cols-4">
                      <div>
                        <div className="text-slate-500">{t.precipProb}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {d.precipitationProbabilityMax}% · {d.precipitationSum.toFixed(1)} mm
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">{t.wind}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {Math.round(d.windSpeedMax)} km/s ({compassDirection(d.windDirectionDominant, lang)})
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">{t.humidity}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {d.humidityMean != null ? `${Math.round(d.humidityMean)}%` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">{t.sunrise} / {t.sunset}</div>
                        <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {d.sunrise.slice(11, 16)} · {d.sunset.slice(11, 16)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTHLY */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-3.5 text-sm text-sky-900">
            <span className="font-semibold">{t.forecastLabel}:</span> 14 kun.{' '}
            <span className="font-semibold">{t.historicalLabel}:</span> 30 kun (alohida belgilangan).
          </div>

          {climateLoading && !climate ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">
              Open-Meteo Archive API...
            </div>
          ) : climate ? (
            <>
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: lang === 'ru' ? 'Средняя темп.' : lang === 'en' ? 'Avg temp' : 'O‘rtacha harorat', val: `${climate.summary.avgTemp}°C` },
                  { label: lang === 'ru' ? 'Самый тёплый' : lang === 'en' ? 'Warmest day' : 'Eng issiq davr', val: `${climate.summary.maxTemp}°C` },
                  { label: lang === 'ru' ? 'Самый холодный' : lang === 'en' ? 'Coldest night' : 'Eng sovuq davr', val: `${climate.summary.minTemp}°C` },
                  { label: lang === 'ru' ? 'Осадки всего' : lang === 'en' ? 'Total precip' : 'Jami yog‘in', val: `${climate.summary.totalPrecip} mm` },
                  { label: lang === 'ru' ? 'Дождливые дни' : lang === 'en' ? 'Rainy days' : 'Yog‘inli kunlar', val: `${climate.summary.rainyDays}` },
                  { label: lang === 'ru' ? 'Средн. макс. ветер' : lang === 'en' ? 'Avg max wind' : 'O‘rt. max shamol', val: `${climate.summary.avgWindMax} km/s` },
                ].map((m) => (
                  <div key={m.label} className="bg-white px-4 py-3.5">
                    <div className="text-xs text-slate-500">{m.label}</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{t.historicalLabel}</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {climate.startDate} — {climate.endDate}
                  </span>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={climate.days.map((d) => ({
                        label: d.date.slice(5),
                        mean: d.tempMean,
                        max: d.tempMax,
                        min: d.tempMin,
                        precip: d.precipitationSum,
                      }))}
                      margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} interval={2} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="°" />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="mm" />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar yAxisId="right" dataKey="precip" name="mm" fill="#bae6fd" radius={[2, 2, 0, 0]} />
                      <Line yAxisId="left" type="monotone" dataKey="max" name="Max °C" stroke="#0284c7" strokeWidth={2} dot={false} />
                      <Line yAxisId="left" type="monotone" dataKey="min" name="Min °C" stroke="#64748b" strokeWidth={1.6} strokeDasharray="4 4" dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* PRECIPITATION */}
      {activeTab === 'precip' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Droplets className="h-4 w-4 text-sky-600" />
                {t.rainProb}
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {d0?.precipitationProbabilityMax ?? 0}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t.rainAmount}</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {(d0?.rainSum ?? 0).toFixed(1)} mm
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">{t.snowAmount}</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {(d0?.snowfallSum ?? 0).toFixed(1)} cm
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-base font-semibold text-slate-900">
              {t.tabPrecip} (24h)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={hourlyChartData.slice(0, 24)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="mm" />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Bar yAxisId="left" dataKey="precipMm" name="mm" fill="#0284c7" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="precipProb" name="%" stroke="#0f172a" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* WIND */}
      {activeTab === 'wind' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <WindCompass deg={c.windDirection} speed={c.windSpeed} lang={lang} />
            <div className="mt-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex justify-between py-1">
                <span>{t.gusts}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{Math.round(c.windGusts)} km/s</span>
              </div>
              <div className="flex justify-between py-1">
                <span>{t.maxWind}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{Math.round(d0?.windSpeedMax ?? 0)} km/s</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div
              className={`flex items-start gap-3 rounded-xl border px-5 py-3.5 text-sm ${
                windAdv.level === 'severe' || windAdv.level === 'strong'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {(windAdv.level === 'severe' || windAdv.level === 'strong') && (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>{windAdv.text}</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-4 text-base font-semibold text-slate-900">{t.tabWind} (24h, km/s)</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={hourlyChartData.slice(0, 24)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Area type="monotone" dataKey="gust" name={t.gusts} stroke="#94a3b8" fill="#f1f5f9" strokeWidth={1.6} />
                    <Line type="monotone" dataKey="wind" name={t.wind} stroke="#0284c7" strokeWidth={2.2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUN & UV */}
      {activeTab === 'sun' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Sunrise className="h-5 w-5 text-amber-500" />
            <div className="mt-3 text-xs text-slate-500">{t.sunrise}</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {d0?.sunrise?.slice(11, 16) ?? '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Sunset className="h-5 w-5 text-orange-500" />
            <div className="mt-3 text-xs text-slate-500">{t.sunset}</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {d0?.sunset?.slice(11, 16) ?? '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Sun className="h-5 w-5 text-sky-600" />
            <div className="mt-3 text-xs text-slate-500">{t.daylight}</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {d0 ? formatDuration(d0.daylightDurationSec) : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {t.nextSunrise}: {nextSunriseCountdown}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Sun className="h-5 w-5 text-amber-600" />
            <div className="mt-3 text-xs text-slate-500">{t.uvIndex} (max)</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {d0?.uvIndexMax ?? '—'}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-600">
              {uvLevel(d0?.uvIndexMax ?? null, lang)}
            </div>
          </div>
        </div>
      )}

      {/* AIR QUALITY */}
      {activeTab === 'aqi' && (
        <div className="space-y-6">
          {!aqi || aqi.usAqi == null ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center text-sm text-slate-600">
              {lang === 'ru'
                ? 'Данные о качестве воздуха для этой локации временно недоступны.'
                : lang === 'en'
                  ? 'Real-time air quality data is currently unavailable for this coordinate.'
                  : 'Ushbu hudud uchun havo sifati ma’lumotlari hozircha mavjud emas.'}
            </div>
          ) : (
            <>
              <div className={`rounded-xl border border-slate-200 p-6 ${aqiMeta.bgClass}`}>
                <div className="text-xs font-medium text-slate-600">{placeName} · Open-Meteo Air Quality API</div>
                <div className="mt-2 flex flex-wrap items-baseline gap-4">
                  <span className="font-mono text-4xl font-semibold text-slate-900 tabular-nums">
                    {aqi.usAqi}
                  </span>
                  <span className={`text-lg font-semibold ${aqiMeta.colorClass}`}>
                    {aqiMeta.dot} {aqiMeta.label}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  US AQI · European AQI: {aqi.europeanAqi ?? '—'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'PM2.5', value: aqi.pm25, unit: 'µg/m³' },
                  { label: 'PM10', value: aqi.pm10, unit: 'µg/m³' },
                  { label: 'Ozon (O₃)', value: aqi.ozone, unit: 'µg/m³' },
                  { label: 'NO₂', value: aqi.nitrogenDioxide, unit: 'µg/m³' },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="text-xs text-slate-500">{metric.label}</div>
                    <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                      {metric.value != null ? metric.value.toFixed(1) : '—'}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">{metric.unit}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: 'PM2.5', val: aqi.pm25 ?? 0 },
                        { name: 'PM10', val: aqi.pm10 ?? 0 },
                        { name: 'O₃', val: aqi.ozone ?? 0 },
                        { name: 'NO₂', val: aqi.nitrogenDioxide ?? 0 },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar dataKey="val" name="µg/m³" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
