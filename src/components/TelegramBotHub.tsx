import { useEffect, useState } from 'react';
import { Bot, Check, Copy, Download, FileCode, KeyRound, Send } from 'lucide-react';
import type { Language, WeatherPayload } from '../shared/types.ts';
import { UI_COPY } from '../shared/i18n.ts';
import { aqiLevel, compassDirection, weatherInfo } from '../shared/weatherMeta.ts';

interface TelegramBotHubProps {
  lang: Language;
  placeName: string;
  weather: WeatherPayload | null;
  botStatus: { configured: boolean; running: boolean; username: string | null; adminIdsCount: number } | null;
}

type BotScreen = 'welcome' | 'menu' | 'current' | 'hourly' | 'daily' | 'aqi' | 'wind' | 'sun';

interface PythonFileEntry {
  path: string;
  size: number;
}

export function TelegramBotHub({ lang, placeName, weather, botStatus }: TelegramBotHubProps) {
  const t = UI_COPY[lang];
  const [subView, setSubView] = useState<'preview' | 'code' | 'setup'>('preview');
  const [screen, setScreen] = useState<BotScreen>('welcome');
  const [files, setFiles] = useState<PythonFileEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<string>('bot.py');
  const [fileContent, setFileContent] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (subView === 'code' && files.length === 0) {
      fetch('/api/python-files')
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.files)) {
            setFiles(d.files);
            const initial = d.files.find((f: PythonFileEntry) => f.path === 'bot.py') ?? d.files[0];
            if (initial) setSelectedFile(initial.path);
          }
        })
        .catch(() => {});
    }
  }, [subView, files.length]);

  useEffect(() => {
    if (subView === 'code' && selectedFile) {
      fetch(`/api/python-files/content?path=${encodeURIComponent(selectedFile)}`)
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.content === 'string') setFileContent(d.content);
        })
        .catch(() => {});
    }
  }, [subView, selectedFile]);

  const handleCopy = () => {
    navigator.clipboard.writeText(fileContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const renderBotMessage = () => {
    if (screen === 'welcome') {
      return (
        <div className="space-y-3">
          <div className="rounded-xl rounded-tl-xs bg-white p-3.5 text-sm leading-relaxed text-slate-800 shadow-xs">
            <p className="font-semibold">🌤️ MeteoUZ’ga xush kelibsiz!</p>
            <p className="mt-1.5 text-slate-600">
              {lang === 'ru'
                ? 'Точный и подробный прогноз погоды по всем 14 регионам Узбекистана.'
                : lang === 'en'
                  ? 'Accurate weather forecasts across all 14 regions of Uzbekistan.'
                  : 'O‘zbekiston bo‘yicha aniq va batafsil ob-havo ma’lumotlarini bir joyda kuzating.'}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              {lang === 'ru' ? 'Текущий регион:' : lang === 'en' ? 'Current location:' : 'Tanlangan hudud:'} <strong>{placeName}</strong>
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              onClick={() => setScreen('menu')}
              className="rounded-lg bg-sky-600/90 px-3 py-2 text-xs font-medium text-white hover:bg-sky-700"
            >
              📍 {placeName} — Asosiy menyu
            </button>
            <button
              onClick={() => setScreen('current')}
              className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              🌤️ Hozirgi ob-havo
            </button>
          </div>
        </div>
      );
    }

    if (screen === 'menu') {
      return (
        <div className="space-y-2.5">
          <div className="rounded-xl rounded-tl-xs bg-white p-3.5 text-sm text-slate-800 shadow-xs">
            <div className="font-semibold">🌤️ MeteoUZ — {placeName}</div>
            <div className="mt-1 text-xs text-slate-500">Kerakli bo‘limni tanlang:</div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button onClick={() => setScreen('current')} className="col-span-2 rounded-lg bg-sky-600/90 px-3 py-2 text-xs font-medium text-white hover:bg-sky-700">
              🌤️ Hozirgi ob-havo
            </button>
            <button onClick={() => setScreen('hourly')} className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
              🕒 Soatlik
            </button>
            <button onClick={() => setScreen('daily')} className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
              📅 Kunlik
            </button>
            <button onClick={() => setScreen('wind')} className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
              💨 Shamol
            </button>
            <button onClick={() => setScreen('sun')} className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
              ☀️ Quyosh
            </button>
            <button onClick={() => setScreen('aqi')} className="col-span-2 rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
              🌫️ Havo sifati (AQI)
            </button>
          </div>
        </div>
      );
    }

    if (!weather) {
      return <div className="rounded-xl bg-white p-3.5 text-xs text-slate-500">Yuklanmoqda...</div>;
    }

    const c = weather.current;
    const d0 = weather.daily[0];
    const cond = weatherInfo(c.weatherCode, lang);
    const aq = weather.airQuality;
    const aqMeta = aqiLevel(aq?.usAqi ?? null, lang);

    return (
      <div className="space-y-2.5">
        <div className="rounded-xl rounded-tl-xs bg-white p-3.5 font-mono text-[12px] leading-relaxed text-slate-800 shadow-xs whitespace-pre-line">
          {screen === 'current' &&
            `${cond.emoji} ${placeName}\n🌡 ${Math.round(c.temperature)}°C (${cond.label})\n🤔 His qilinishi: ${Math.round(c.apparentTemperature)}°C\n📉 Min/Max: ${Math.round(d0?.tempMin ?? 0)}° / ${Math.round(d0?.tempMax ?? 0)}°\n💨 Shamol: ${Math.round(c.windSpeed)} km/s ${compassDirection(c.windDirection, lang)}\n💧 Namlik: ${Math.round(c.humidity)}%\n🔽 Bosim: ${Math.round(c.pressure)} hPa\n🌧 Yog‘in ehtimoli: ${c.precipitationProbability ?? 0}%\n☁ Bulutlilik: ${Math.round(c.cloudCover)}%`}
          {screen === 'hourly' &&
            `🕒 ${placeName} — Soatlik prognoz\n\n` +
              weather.hourly
                .slice(0, 8)
                .map((h) => `${h.time.slice(11, 16)} — ${weatherInfo(h.weatherCode, lang).emoji} ${Math.round(h.temperature)}°C · ${h.precipitationProbability}%`)
                .join('\n')}
          {screen === 'daily' &&
            `📅 ${placeName} — 7 kunlik prognoz\n\n` +
              weather.daily
                .slice(0, 7)
                .map((d) => `${d.date.slice(5)} — ${weatherInfo(d.weatherCode, lang).emoji} ${Math.round(d.tempMax)}°/${Math.round(d.tempMin)}° · ${d.precipitationProbabilityMax}%`)
                .join('\n')}
          {screen === 'wind' &&
            `💨 ${placeName} — Shamol\n\nTezlik: ${Math.round(c.windSpeed)} km/s\nZarbalar: ${Math.round(c.windGusts)} km/s\nYo‘nalish: ${compassDirection(c.windDirection, lang)} (${Math.round(c.windDirection)}°)`}
          {screen === 'sun' &&
            `☀️ ${placeName} — Quyosh va UV\n\nChiqish: ${d0?.sunrise?.slice(11, 16) ?? '—'}\nBotish: ${d0?.sunset?.slice(11, 16) ?? '—'}\nUV (max): ${d0?.uvIndexMax ?? '—'}`}
          {screen === 'aqi' &&
            (aq && aq.usAqi != null
              ? `🌫 ${placeName} — Havo sifati\n\n${aqMeta.dot} ${aqMeta.label}\nUS AQI: ${aq.usAqi}\nPM2.5: ${aq.pm25 ?? '—'} µg/m³\nPM10: ${aq.pm10 ?? '—'} µg/m³\nO₃: ${aq.ozone ?? '—'} µg/m³\nNO₂: ${aq.nitrogenDioxide ?? '—'} µg/m³`
              : `🌫 ${placeName}\nHavo sifati ma’lumotlari hozircha mavjud emas.`)}
        </div>
        <button
          onClick={() => setScreen('menu')}
          className="w-full rounded-lg bg-slate-800/80 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          ⬅️ Asosiy menyu
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">MeteoUZ Telegram Bot</h2>
          <p className="mt-1 text-sm text-slate-500">
            Python 3.11+ · aiogram 3.x · PostgreSQL · SQLAlchemy 2.x · Alembic · APScheduler · Matplotlib
          </p>
        </div>
        <a
          href="/api/download/meteouz-python"
          className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          {t.downloadZip}
        </a>
      </div>

      {/* Sub tabs */}
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {[
          { key: 'preview', label: lang === 'ru' ? 'Живой предпросмотр' : lang === 'en' ? 'Live preview' : 'Jonli ko‘rinish' },
          { key: 'setup', label: lang === 'ru' ? 'Токен и настройка' : lang === 'en' ? 'Token & setup' : 'Token va sozlash' },
          { key: 'code', label: lang === 'ru' ? 'Исходный код' : lang === 'en' ? 'Source code' : 'Python kodi' },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setSubView(item.key as 'preview' | 'code' | 'setup')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subView === item.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {subView === 'preview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
          {/* Phone-style Telegram chat preview */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-sky-950/90 shadow-sm">
            <div className="flex items-center gap-3 border-b border-white/10 bg-slate-900 px-4 py-3 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-600">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">
                  {botStatus?.username ? `@${botStatus.username}` : 'MeteoUZ Bot'}
                </div>
                <div className="text-[11px] text-sky-200">
                  {botStatus?.running ? 'Live Telegram polling' : 'Interactive real-data preview'}
                </div>
              </div>
            </div>
            <div className="min-h-[380px] bg-gradient-to-b from-sky-100/80 to-slate-200/80 p-4">
              {renderBotMessage()}
            </div>
            <div className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2.5">
              <input
                type="text"
                readOnly
                value="/start"
                className="flex-1 rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-700"
              />
              <button
                onClick={() => setScreen('welcome')}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-700"
                aria-label="Send /start"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">
                {lang === 'ru' ? 'Статус подключения Telegram' : lang === 'en' ? 'Telegram connection status' : 'Telegram ulanish holati'}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                {botStatus?.running
                  ? `Bot @${botStatus.username} hozir jonli rejimda ishlamoqda va barcha foydalanuvchilar Admin Panelda ko‘rinmoqda.`
                  : 'Agar BOT_TOKEN va ADMIN_IDS qiymatlarini server .env / Secrets bo‘limiga qo‘shsangiz, bot darhol jonli rejimda Telegram foydalanuvchilariga javob bera boshlaydi.'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <div className="text-slate-500">BOT_TOKEN</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {botStatus?.configured ? 'Sozlangan' : 'Kiritilmagan'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <div className="text-slate-500">ADMIN_IDS</div>
                  <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {botStatus?.adminIdsCount ?? 0} ta admin
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">
                {lang === 'ru' ? 'Что входит в ZIP-архив' : lang === 'en' ? 'Included in the Python package' : 'Yuklab olinadigan loyiha tarkibi'}
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-600 sm:grid-cols-2">
                <li>14 ta hudud va 203 ta tuman bazasi</li>
                <li>Open-Meteo + Air Quality + Archive API</li>
                <li>SQLAlchemy 2.x async ORM va Alembic</li>
                <li>Matplotlib 4 xil PNG grafiklar</li>
                <li>APScheduler (Asia/Tashkent) bildirishnomalar</li>
                <li>O‘zbek, Rus, Ingliz tillari (i18n)</li>
                <li>Owner-only /admin panel va broadcast</li>
                <li>Dockerfile, docker-compose.yml va testlar</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {subView === 'setup' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 h-5 w-5 text-sky-600 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                BOT_TOKEN va ADMIN_IDS qanday olinadi?
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Tokenlar hech qachon kod ichida saqlanmaydi — faqat <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.env</code> yoki server Secrets panelida belgilanadi.
              </p>
            </div>
          </div>

          <ol className="space-y-4 text-sm text-slate-700 list-decimal pl-5">
            <li>
              Telegram’da <strong>@BotFather</strong> ni oching, <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">/newbot</code> buyrug‘ini yuboring va olingan <strong>BOT_TOKEN</strong> ni nusxalang.
            </li>
            <li>
              <strong>@userinfobot</strong> ga yozib o‘zingizning raqamli Telegram ID’ingizni oling — bu sizning <strong>ADMIN_IDS</strong> qiymatingiz bo‘ladi (faqat shu ID egasi <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">/admin</code> buyrug‘iga kira oladi).
            </li>
            <li>
              AI Studio <strong>Settings → Secrets</strong> bo‘limiga <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">BOT_TOKEN</code>, <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">ADMIN_IDS</code> va <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">ADMIN_PASSCODE</code> qiymatlarini kiriting.
            </li>
            <li>
              Yoki <strong>Python botni yuklab olish (.zip)</strong> tugmasi orqali loyihani kompyuteringizga yuklab olib, <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">docker compose up -d --build</code> buyrug‘i bilan ishga tushiring.
            </li>
          </ol>

          <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
{`# MeteoUZ/.env
BOT_TOKEN=123456789:YOUR_BOTFATHER_TOKEN
ADMIN_IDS=YOUR_TELEGRAM_NUMERIC_ID
DATABASE_URL=postgresql+asyncpg://meteouz:meteouz@localhost:5432/meteouz
DEFAULT_TIMEZONE=Asia/Tashkent`}
          </pre>
        </div>
      )}

      {subView === 'code' && (
        <div className="grid min-h-[500px] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-[260px_1fr]">
          <div className="max-h-[540px] overflow-y-auto border-b border-slate-200 bg-slate-50/70 p-2 lg:border-r lg:border-b-0">
            {files.map((f) => {
              const active = f.path === selectedFile;
              return (
                <button
                  key={f.path}
                  onClick={() => setSelectedFile(f.path)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors ${
                    active ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <FileCode className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{f.path}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
              <span className="font-mono text-xs font-medium text-slate-700">{selectedFile}</span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="max-h-[490px] flex-1 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              {fileContent}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
