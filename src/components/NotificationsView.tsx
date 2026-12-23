import { useEffect, useState } from 'react';
import { Bell, Check, Clock } from 'lucide-react';
import type { Language, NotificationMode, NotificationSettings } from '../shared/types.ts';
import { UI_COPY } from '../shared/i18n.ts';

interface NotificationsViewProps {
  settings: NotificationSettings;
  placeName: string;
  lang: Language;
  onSave: (patch: Partial<NotificationSettings>) => Promise<void>;
}

const MODES: Array<{ key: NotificationMode; uz: string; ru: string; en: string }> = [
  { key: 'all', uz: 'Barcha ogohlantirishlar', ru: 'Все уведомления', en: 'All alerts' },
  { key: 'morning_only', uz: 'Faqat ertalabki xabar', ru: 'Только утром', en: 'Morning only' },
  { key: 'evening_only', uz: 'Faqat kechki xabar', ru: 'Только вечером', en: 'Evening only' },
  { key: 'critical_only', uz: 'Faqat muhim ogohlantirishlar', ru: 'Только важные', en: 'Critical only' },
  { key: 'paused', uz: 'Vaqtincha to‘xtatish', ru: 'Пауза', en: 'Paused' },
];

export function NotificationsView({ settings, placeName, lang, onSave }: NotificationsViewProps) {
  const [draft, setDraft] = useState<NotificationSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const t = UI_COPY[lang];

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const toggleRow = (
    key: keyof Pick<
      NotificationSettings,
      'morningEnabled' | 'eveningEnabled' | 'rainAlert' | 'snowAlert' | 'windAlert' | 'temperatureAlert'
    >,
    title: string,
    description: string,
  ) => {
    const active = draft[key];
    return (
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-3.5 last:border-b-0">
        <div>
          <div className="text-sm font-medium text-slate-900">{title}</div>
          <div className="mt-0.5 text-xs text-slate-500">{description}</div>
        </div>
        <button
          type="button"
          onClick={() => setDraft((prev) => ({ ...prev, [key]: !prev[key] }))}
          aria-pressed={active}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            active ? 'bg-sky-600' : 'bg-slate-200'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
              active ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.navAlerts}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'ru'
              ? `Расписание и пороги уведомлений для «${placeName}» (Asia/Tashkent).`
              : lang === 'en'
                ? `Schedule and alert rules for ${placeName} (Asia/Tashkent).`
                : `«${placeName}» uchun kunlik va muhim ogohlantirishlar (Asia/Tashkent).`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 text-sm font-semibold text-slate-900">
            {lang === 'ru' ? 'Режим отправки' : lang === 'en' ? 'Delivery mode' : 'Yuborish rejimi'}
          </div>
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => {
              const selected = draft.mode === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => setDraft((p) => ({ ...p, mode: m.key }))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m[lang]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Clock className="h-4 w-4 text-sky-600" />
            <span>{lang === 'ru' ? 'Время рассылки (Asia/Tashkent)' : lang === 'en' ? 'Schedule times (Asia/Tashkent)' : 'Yuborish vaqtlari (Asia/Tashkent)'}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                {lang === 'ru' ? 'Утренний прогноз' : lang === 'en' ? 'Morning summary' : 'Ertalabki ob-havo'}
              </span>
              <input
                type="time"
                value={draft.morningTime}
                onChange={(e) => setDraft((p) => ({ ...p, morningTime: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                {lang === 'ru' ? 'Вечерний прогноз на завтра' : lang === 'en' ? 'Evening tomorrow preview' : 'Kechqurun ertangi prognoz'}
              </span>
              <input
                type="time"
                value={draft.eveningTime}
                onChange={(e) => setDraft((p) => ({ ...p, eveningTime: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-2">
          {toggleRow(
            'morningEnabled',
            lang === 'ru' ? 'Утренняя сводка' : lang === 'en' ? 'Morning weather digest' : 'Har kungi ertalabki ob-havo',
            lang === 'ru' ? 'Текущая температура, минимум и максимум на день' : lang === 'en' ? 'Current temp, daily low/high and wind summary' : 'Bugungi harorat, min/max va shamol haqida qisqa xabar',
          )}
          {toggleRow(
            'eveningEnabled',
            lang === 'ru' ? 'Вечерний прогноз на завтра' : lang === 'en' ? 'Evening forecast for tomorrow' : 'Kechqurun ertangi prognoz',
            lang === 'ru' ? 'Краткая сводка на следующий день' : lang === 'en' ? 'Overnight preview of the next day’s weather' : 'Ertangi kunning asosiy ko‘rsatkichlari va yog‘in ehtimoli',
          )}
          {toggleRow(
            'rainAlert',
            lang === 'ru' ? 'Предупреждение о дожде' : lang === 'en' ? 'Rain alerts' : 'Yomg‘ir haqida ogohlantirish',
            lang === 'ru' ? 'Уведомление при вероятности ≥ 75%' : lang === 'en' ? 'Triggered when probability reaches ≥ 75%' : 'Yog‘in ehtimoli ≥ 75% bo‘lganda ogohlantirish',
          )}
          {toggleRow(
            'snowAlert',
            lang === 'ru' ? 'Предупреждение о снеге' : lang === 'en' ? 'Snow alerts' : 'Qor haqida ogohlantirish',
            lang === 'ru' ? 'При прогнозируемом снегопаде' : lang === 'en' ? 'Triggered on forecasted snowfall' : 'Qor yog‘ishi kutilganda xabar yuborish',
          )}
          {toggleRow(
            'windAlert',
            lang === 'ru' ? 'Сильный ветер' : lang === 'en' ? 'Strong wind alerts' : 'Kuchli shamol haqida ogohlantirish',
            lang === 'ru' ? 'При порывах ≥ 45 км/ч' : lang === 'en' ? 'Triggered when gusts exceed ≥ 45 km/h' : 'Shamol zarbalari ≥ 45 km/soat bo‘lganda',
          )}
          {toggleRow(
            'temperatureAlert',
            lang === 'ru' ? 'Экстремальная температура' : lang === 'en' ? 'Extreme temperature shift' : 'Juda issiq yoki sovuq ob-havo',
            lang === 'ru' ? 'При температуре ≥ +40°C или ≤ -12°C' : lang === 'en' ? 'Alert at ≥ +40°C or ≤ -12°C' : 'Harorat ≥ +40°C yoki ≤ -12°C ga yetganda',
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
          >
            {savedNotice ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
            {savedNotice ? t.savedSuccess : t.saveChanges}
          </button>
          <span className="text-xs text-slate-500">
            {lang === 'ru'
              ? 'Настройки сохраняются на сервере с защитой от дубликатов.'
              : lang === 'en'
                ? 'Preferences persist server-side with deduplication.'
                : 'Sozlamalar serverda saqlanadi va takroriy xabarlardan himoyalangan.'}
          </span>
        </div>
      </div>

      <aside className="rounded-xl border border-slate-200 bg-white p-5 self-start">
        <h3 className="text-sm font-semibold text-slate-900">
          {lang === 'ru' ? 'Пример сообщения в Telegram' : lang === 'en' ? 'Telegram message preview' : 'Telegram xabar namunasi'}
        </h3>
        <div className="mt-3 rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
          <div className="font-semibold">
            {draft.mode === 'paused' ? '⏸️ Bildirishnomalar to‘xtatilgan' : `🌅 ${placeName}`}
          </div>
          {draft.mode !== 'paused' && (
            <>
              <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
                {draft.morningEnabled ? `Ertalab: ${draft.morningTime}` : 'Ertalab: o‘chiq'}
                {' · '}
                {draft.eveningEnabled ? `Kechqurun: ${draft.eveningTime}` : 'Kechqurun: o‘chiq'}
              </div>
              <div className="mt-2 text-xs text-slate-600">
                {[
                  draft.rainAlert && 'Yomg‘ir',
                  draft.snowAlert && 'Qor',
                  draft.windAlert && 'Shamol',
                  draft.temperatureAlert && 'Harorat',
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
