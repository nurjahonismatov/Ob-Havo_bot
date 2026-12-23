import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  CloudSun,
  MapPin,
  Menu,
  Navigation,
  RefreshCw,
  Shield,
  Star,
  X,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { FavoritesView } from './components/FavoritesView.tsx';
import { LocationPickerModal } from './components/LocationPickerModal.tsx';
import { NotificationsView } from './components/NotificationsView.tsx';
import { TelegramBotHub } from './components/TelegramBotHub.tsx';
import { WeatherViews, type WeatherSubTab } from './components/WeatherViews.tsx';
import { UI_COPY } from './shared/i18n.ts';
import type {
  ClimatePayload,
  District,
  FavoriteLocation,
  Language,
  NotificationSettings,
  Region,
  UserProfile,
  WeatherPayload,
} from './shared/types.ts';
import { weatherInfo } from './shared/weatherMeta.ts';

type MainSection = 'weather' | 'favorites' | 'alerts' | 'bot' | 'admin';

const HERO_IMAGE = '/src/assets/images/uzbekistan_sky_hero_1798021116824.jpg';

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  morningEnabled: true,
  eveningEnabled: true,
  rainAlert: true,
  snowAlert: true,
  windAlert: true,
  temperatureAlert: true,
  morningTime: '07:00',
  eveningTime: '20:00',
  mode: 'all',
  timezone: 'Asia/Tashkent',
};

function getOrCreateClientId(): string {
  const key = 'meteouz_client_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const created = `web_${crypto.randomUUID().slice(0, 12)}`;
    localStorage.setItem(key, created);
    return created;
  } catch {
    return `web_${Date.now()}`;
  }
}

export default function App() {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [lang, setLang] = useState<Language>('uz');
  const [section, setSection] = useState<MainSection>('weather');
  const [weatherTab, setWeatherTab] = useState<WeatherSubTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [regions, setRegions] = useState<Region[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<number>(1);
  const [selectedDistrictId, setSelectedDistrictId] = useState<number>(101);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [climate, setClimate] = useState<ClimatePayload | null>(null);
  const [climateLoading, setClimateLoading] = useState(false);

  const [botStatus, setBotStatus] = useState<{
    configured: boolean;
    running: boolean;
    username: string | null;
    adminIdsCount: number;
  } | null>(null);

  const t = UI_COPY[lang];

  const activeRegion = useMemo(
    () => regions.find((r) => r.id === selectedRegionId) ?? regions[0] ?? null,
    [regions, selectedRegionId],
  );
  const activeDistrict = useMemo(
    () =>
      activeRegion?.districts.find((d) => d.id === selectedDistrictId) ??
      activeRegion?.districts[0] ??
      null,
    [activeRegion, selectedDistrictId],
  );

  const placeName = activeDistrict
    ? lang === 'ru'
      ? activeDistrict.name_ru
      : lang === 'en'
        ? activeDistrict.name_en
        : activeDistrict.name_uz
    : 'Toshkent';

  const regionName = activeRegion
    ? lang === 'ru'
      ? activeRegion.name_ru
      : lang === 'en'
        ? activeRegion.name_en
        : activeRegion.name_uz
    : 'Toshkent shahri';

  // Load regions + bot status + sync user profile on boot
  useEffect(() => {
    void fetch('/api/locations')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.regions)) setRegions(d.regions);
      })
      .catch(() => {});

    void fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => {
        if (d.bot) setBotStatus(d.bot);
      })
      .catch(() => {});

    void fetch('/api/users/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((profile: UserProfile | null) => {
        if (profile) {
          setUserProfile(profile);
          setLang(profile.language);
          setSelectedRegionId(profile.regionId);
          setSelectedDistrictId(profile.districtId);
        }
      })
      .catch(() => {});
  }, [clientId]);

  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Weather API error');
      }
      const data = (await res.json()) as WeatherPayload;
      setWeather(data);
    } catch (e) {
      setWeatherError(e instanceof Error ? e.message : 'Unable to fetch weather');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeDistrict) return;
    setClimate(null);
    void fetchWeather(activeDistrict.latitude, activeDistrict.longitude);
  }, [activeDistrict, fetchWeather]);

  const handleRequestClimate = useCallback(async () => {
    if (!activeDistrict) return;
    setClimateLoading(true);
    try {
      const res = await fetch(
        `/api/climate?lat=${activeDistrict.latitude}&lon=${activeDistrict.longitude}`,
      );
      if (res.ok) {
        setClimate(await res.json());
      }
    } finally {
      setClimateLoading(false);
    }
  }, [activeDistrict]);

  const persistUser = useCallback(
    async (patch: {
      language?: Language;
      regionId?: number;
      districtId?: number;
      latitude?: number;
      longitude?: number;
    }) => {
      const res = await fetch('/api/users/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, ...patch }),
      });
      if (res.ok) {
        setUserProfile(await res.json());
      }
    },
    [clientId],
  );

  const handleSelectLocation = (region: Region, district: District) => {
    setSelectedRegionId(region.id);
    setSelectedDistrictId(district.id);
    setSection('weather');
    void persistUser({
      regionId: region.id,
      districtId: district.id,
      latitude: district.latitude,
      longitude: district.longitude,
    });
  };

  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    void persistUser({ language: newLang });
  };

  const handleDetectGps = async (): Promise<{
    region: Region;
    district: District;
    distanceKm: number;
  } | null> => {
    if (!navigator.geolocation) return null;
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const res = await fetch(
              `/api/locations/nearest?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
            );
            if (!res.ok) {
              resolve(null);
              return;
            }
            resolve(await res.json());
          } catch {
            resolve(null);
          }
        },
        () => resolve(null),
        { timeout: 8000 },
      );
    });
  };

  const isSavedFavorite = useMemo(() => {
    if (!activeDistrict || !userProfile) return false;
    return userProfile.favorites.some(
      (f) =>
        Math.abs(f.latitude - activeDistrict.latitude) < 0.005 &&
        Math.abs(f.longitude - activeDistrict.longitude) < 0.005,
    );
  }, [activeDistrict, userProfile]);

  const handleToggleFavorite = async () => {
    if (!activeDistrict || !activeRegion) return;
    if (isSavedFavorite) {
      const existing = userProfile?.favorites.find(
        (f) =>
          Math.abs(f.latitude - activeDistrict.latitude) < 0.005 &&
          Math.abs(f.longitude - activeDistrict.longitude) < 0.005,
      );
      if (existing) {
        const res = await fetch(`/api/users/${encodeURIComponent(clientId)}/favorites/${existing.id}`, {
          method: 'DELETE',
        });
        if (res.ok) setUserProfile(await res.json());
      }
    } else {
      const res = await fetch('/api/users/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          name: placeName,
          regionId: activeRegion.id,
          districtId: activeDistrict.id,
          latitude: activeDistrict.latitude,
          longitude: activeDistrict.longitude,
        }),
      });
      if (res.ok) setUserProfile(await res.json());
    }
  };

  const handleOpenFavorite = (fav: FavoriteLocation) => {
    if (fav.regionId && fav.districtId) {
      setSelectedRegionId(fav.regionId);
      setSelectedDistrictId(fav.districtId);
    }
    setSection('weather');
  };

  const handleRemoveFavorite = async (id: string) => {
    const res = await fetch(`/api/users/${encodeURIComponent(clientId)}/favorites/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) setUserProfile(await res.json());
  };

  const handleSaveNotifications = async (patch: Partial<NotificationSettings>) => {
    const res = await fetch('/api/users/notifications', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, ...patch }),
    });
    if (res.ok) {
      setUserProfile(await res.json());
    }
  };

  const navItems: Array<{ key: MainSection; label: string; icon: typeof CloudSun }> = [
    { key: 'weather', label: t.navWeather, icon: CloudSun },
    { key: 'favorites', label: t.navFavorites, icon: Star },
    { key: 'alerts', label: t.navAlerts, icon: Bell },
    { key: 'bot', label: t.navBot, icon: Bot },
    { key: 'admin', label: t.navAdmin, icon: Shield },
  ];

  const currentCond = weather ? weatherInfo(weather.current.weatherCode, lang) : null;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-6">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900">
            Meteo<span className="text-sky-600">UZ</span>
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setSection(item.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <button
            onClick={() => setPickerOpen(true)}
            className="flex w-full flex-col items-start rounded-lg bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-100"
          >
            <span className="text-xs text-slate-500">{t.changeLocation}</span>
            <span className="mt-0.5 truncate text-sm font-semibold text-slate-900">{placeName}</span>
            <span className="truncate text-[11px] text-slate-500">{regionName}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative flex w-64 max-w-[80vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-xl font-bold text-slate-900">
                Meteo<span className="text-sky-600">UZ</span>
              </span>
              <button onClick={() => setMobileNavOpen(false)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setSection(item.key);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      active ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Line Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-medium text-slate-500">
              MeteoUZ <span className="mx-1.5 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">
                {navItems.find((i) => i.key === section)?.label}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5">
              {(['uz', 'ru', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  onClick={() => handleLanguageChange(code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium uppercase transition-colors ${
                    lang === code ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              onClick={() => activeDistrict && void fetchWeather(activeDistrict.latitude, activeDistrict.longitude)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              title={t.refresh}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t.refresh}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {section === 'weather' && (
            <div className="space-y-6">
              {/* Hero Weather Banner */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-sky-800 via-sky-700 to-slate-900 text-white">
                <img
                  src={HERO_IMAGE}
                  alt={placeName}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/45 to-sky-900/35" />

                <div className="relative flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
                  <div>
                    <div className="text-xs font-medium text-sky-100">
                      {regionName} · Asia/Tashkent
                    </div>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {placeName}
                    </h1>
                    {weather && currentCond ? (
                      <div className="mt-4 flex flex-wrap items-baseline gap-4">
                        <span className="font-mono text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
                          {Math.round(weather.current.temperature)}°
                        </span>
                        <div>
                          <div className="text-lg font-medium text-white">
                            {currentCond.emoji} {currentCond.label}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-sky-100 tabular-nums">
                            {weather.current.tempMin != null ? Math.round(weather.current.tempMin) : '—'}° /{' '}
                            {weather.current.tempMax != null ? Math.round(weather.current.tempMax) : '—'}° ·{' '}
                            {t.feelsLike} {Math.round(weather.current.apparentTemperature)}°
                          </div>
                        </div>
                      </div>
                    ) : weatherLoading ? (
                      <div className="mt-4 h-14 w-48 animate-pulse rounded-lg bg-white/15" />
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setPickerOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-sky-50 whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5 text-sky-600" />
                      {t.changeLocation}
                    </button>
                    <button
                      onClick={async () => {
                        const match = await handleDetectGps();
                        if (match) handleSelectLocation(match.region, match.district);
                        else setPickerOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-slate-900/40 px-3 py-2 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-slate-900/60 whitespace-nowrap"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      {t.detectGps}
                    </button>
                    <button
                      onClick={() => void handleToggleFavorite()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-slate-900/40 px-3 py-2 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-slate-900/60 whitespace-nowrap"
                    >
                      <Star className={`h-3.5 w-3.5 ${isSavedFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                      {isSavedFavorite ? t.savedFavorite : t.addFavorite}
                    </button>
                  </div>
                </div>
              </div>

              {weather?.isStale && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
                  {t.staleWarning} ({weather.cacheAgeMinutes} min)
                </div>
              )}

              {weatherError && !weather && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-6 text-sm text-rose-700">
                  {weatherError}
                </div>
              )}

              {weather && (
                <WeatherViews
                  weather={weather}
                  climate={climate}
                  climateLoading={climateLoading}
                  onRequestClimate={() => void handleRequestClimate()}
                  activeTab={weatherTab}
                  onChangeTab={setWeatherTab}
                  lang={lang}
                  placeName={placeName}
                />
              )}
            </div>
          )}

          {section === 'favorites' && (
            <FavoritesView
              favorites={userProfile?.favorites ?? []}
              lang={lang}
              onOpenLocation={handleOpenFavorite}
              onRemoveFavorite={(id) => void handleRemoveFavorite(id)}
              onGoWeather={() => setSection('weather')}
            />
          )}

          {section === 'alerts' && (
            <NotificationsView
              settings={userProfile?.notifications ?? DEFAULT_NOTIFICATIONS}
              placeName={placeName}
              lang={lang}
              onSave={handleSaveNotifications}
            />
          )}

          {section === 'bot' && (
            <TelegramBotHub
              lang={lang}
              placeName={placeName}
              weather={weather}
              botStatus={botStatus}
            />
          )}

          {section === 'admin' && <AdminPanelView lang={lang} />}
        </main>
      </div>

      <LocationPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        regions={regions}
        lang={lang}
        selectedRegionId={selectedRegionId}
        selectedDistrictId={selectedDistrictId}
        onSelect={handleSelectLocation}
        onDetectGps={handleDetectGps}
      />
    </div>
  );
}
