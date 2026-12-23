import { useMemo, useState } from 'react';
import { ChevronRight, MapPin, Navigation, Search, X } from 'lucide-react';
import type { District, Language, Region } from '../shared/types.ts';

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  regions: Region[];
  lang: Language;
  selectedRegionId: number;
  selectedDistrictId: number;
  onSelect: (region: Region, district: District) => void;
  onDetectGps: () => Promise<{ region: Region; district: District; distanceKm: number } | null>;
}

export function LocationPickerModal({
  open,
  onClose,
  regions,
  lang,
  selectedRegionId,
  selectedDistrictId,
  onSelect,
  onDetectGps,
}: LocationPickerModalProps) {
  const [activeRegionId, setActiveRegionId] = useState<number>(selectedRegionId);
  const [query, setQuery] = useState('');
  const [gpsPending, setGpsPending] = useState(false);
  const [gpsMatch, setGpsMatch] = useState<{ region: Region; district: District; distanceKm: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const labelOf = (obj: { name_uz: string; name_ru: string; name_en: string }) =>
    lang === 'ru' ? obj.name_ru : lang === 'en' ? obj.name_en : obj.name_uz;

  const activeRegion = useMemo(
    () => regions.find((r) => r.id === activeRegionId) ?? regions[0],
    [regions, activeRegionId],
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ region: Region; district: District }> = [];
    for (const r of regions) {
      for (const d of r.districts) {
        if (
          d.name_uz.toLowerCase().includes(q) ||
          d.name_ru.toLowerCase().includes(q) ||
          d.name_en.toLowerCase().includes(q) ||
          r.name_uz.toLowerCase().includes(q) ||
          r.name_ru.toLowerCase().includes(q) ||
          r.name_en.toLowerCase().includes(q)
        ) {
          hits.push({ region: r, district: d });
        }
      }
    }
    return hits.slice(0, 40);
  }, [query, regions]);

  if (!open) return null;

  const handleGps = async () => {
    setGpsError(null);
    setGpsPending(true);
    try {
      const match = await onDetectGps();
      if (match) {
        setGpsMatch(match);
      } else {
        setGpsError(
          lang === 'ru'
            ? 'Не удалось получить координаты GPS.'
            : lang === 'en'
              ? 'Could not detect GPS coordinates.'
              : 'GPS koordinatalarini aniqlab bo‘lmadi.',
        );
      }
    } finally {
      setGpsPending(false);
    }
  };

  const title = lang === 'ru' ? 'Выбор региона' : lang === 'en' ? 'Select location' : 'Hududni tanlash';
  const placeholder =
    lang === 'ru'
      ? 'Поиск области или района...'
      : lang === 'en'
        ? 'Search region or district...'
        : 'Viloyat yoki tuman nomini qidiring...';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/60 px-6 py-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
          <button
            onClick={handleGps}
            disabled={gpsPending}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-700 transition-colors hover:bg-sky-100 disabled:opacity-60 whitespace-nowrap"
          >
            <Navigation className="h-4 w-4" />
            {gpsPending
              ? '...'
              : lang === 'ru'
                ? 'Определить по GPS'
                : lang === 'en'
                  ? 'Detect via GPS'
                  : 'GPS orqali aniqlash'}
          </button>
        </div>

        {gpsError && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-sm text-amber-800">{gpsError}</div>
        )}

        {gpsMatch && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200 bg-sky-50 px-6 py-3">
            <div className="text-sm text-slate-800">
              <span className="font-semibold">{labelOf(gpsMatch.district)}</span>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="text-slate-600">{labelOf(gpsMatch.region)}</span>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="font-mono text-xs text-sky-700 tabular-nums">{gpsMatch.distanceKm} km</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setGpsMatch(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
              >
                {lang === 'ru' ? 'Отмена' : lang === 'en' ? 'Cancel' : 'Bekor qilish'}
              </button>
              <button
                onClick={() => {
                  onSelect(gpsMatch.region, gpsMatch.district);
                  setGpsMatch(null);
                  onClose();
                }}
                className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
              >
                {lang === 'ru' ? 'Подтвердить' : lang === 'en' ? 'Confirm' : 'Tasdiqlash'}
              </button>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {query.trim() ? (
            <div className="p-4">
              {searchResults.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  {lang === 'ru' ? 'Ничего не найдено' : lang === 'en' ? 'No matching locations' : 'Hech narsa topilmadi'}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {searchResults.map(({ region, district }) => (
                    <button
                      key={district.id}
                      onClick={() => {
                        onSelect(region, district);
                        onClose();
                      }}
                      className="flex flex-col items-start rounded-lg border border-slate-200 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/60"
                    >
                      <span className="text-sm font-medium text-slate-900">{labelOf(district)}</span>
                      <span className="text-xs text-slate-500">{labelOf(region)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid min-h-[380px] grid-cols-1 md:grid-cols-[260px_1fr]">
              <div className="border-b border-slate-200 bg-slate-50/40 p-3 md:border-r md:border-b-0">
                <div className="flex flex-col gap-0.5">
                  {regions.map((region) => {
                    const active = region.id === activeRegion?.id;
                    return (
                      <button
                        key={region.id}
                        onClick={() => setActiveRegionId(region.id)}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          active
                            ? 'bg-sky-600 font-medium text-white'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        <span className="truncate">{labelOf(region)}</span>
                        <ChevronRight className={`h-4 w-4 shrink-0 ${active ? 'text-sky-100' : 'text-slate-400'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5">
                {activeRegion && (
                  <>
                    <div className="mb-3 flex items-baseline justify-between">
                      <h3 className="text-base font-semibold text-slate-900">{labelOf(activeRegion)}</h3>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {activeRegion.districts.length}{' '}
                        {lang === 'ru' ? 'локаций' : lang === 'en' ? 'districts' : 'hudud'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {activeRegion.districts.map((dist) => {
                        const isSelected = dist.id === selectedDistrictId;
                        return (
                          <button
                            key={dist.id}
                            onClick={() => {
                              onSelect(activeRegion, dist);
                              onClose();
                            }}
                            className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                              isSelected
                                ? 'border-sky-600 bg-sky-50 text-sky-900'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-sm font-medium">{labelOf(dist)}</span>
                            <span className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {dist.latitude.toFixed(3)}, {dist.longitude.toFixed(3)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
