import { MapPin, Star, Trash2 } from 'lucide-react';
import type { FavoriteLocation, Language } from '../shared/types.ts';
import { UI_COPY } from '../shared/i18n.ts';

interface FavoritesViewProps {
  favorites: FavoriteLocation[];
  lang: Language;
  onOpenLocation: (fav: FavoriteLocation) => void;
  onRemoveFavorite: (id: string) => void;
  onGoWeather: () => void;
}

export function FavoritesView({
  favorites,
  lang,
  onOpenLocation,
  onRemoveFavorite,
  onGoWeather,
}: FavoritesViewProps) {
  const t = UI_COPY[lang];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.navFavorites}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'ru'
              ? 'Быстрое переключение между сохранёнными городами и районами'
              : lang === 'en'
                ? 'Quickly switch between saved districts and cities'
                : 'Saqlangan tuman va shaharlar o‘rtasida tez almashing'}
          </p>
        </div>
      </div>

      {favorites.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Star className="mx-auto h-8 w-8 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">{t.noFavoritesTitle}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{t.noFavoritesBody}</p>
          <button
            onClick={onGoWeather}
            className="mt-5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
          >
            {t.navWeather}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{fav.name}</h3>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {fav.latitude.toFixed(4)}, {fav.longitude.toFixed(4)}
                  </p>
                </div>
                <button
                  onClick={() => onRemoveFavorite(fav.id)}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Remove favorite"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={() => onOpenLocation(fav)}
                className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-medium text-sky-600 hover:text-sky-700"
              >
                <MapPin className="h-4 w-4" />
                {lang === 'ru' ? 'Открыть прогноз' : lang === 'en' ? 'Open forecast' : 'Prognozni ochish'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
