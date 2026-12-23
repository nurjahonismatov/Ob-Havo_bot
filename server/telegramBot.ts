import type { Language } from '../src/shared/types.ts';
import {
  findNearestLocation,
  findRegionAndDistrict,
  getLocations,
  getWeatherForCoords,
} from './weatherService.ts';
import {
  findUserByIdOrTelegram,
  getStoreUsers,
  markTelegramUserBlocked,
  recordErrorLog,
  recordNotificationLog,
  upsertUser,
} from './store.ts';

let botRunning = false;
let botUsername: string | null = null;
let pollingAbort: AbortController | null = null;
let lastOffset = 0;

export function parseAdminIds(): number[] {
  const raw = process.env.ADMIN_IDS ?? '';
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

export function getTelegramBotStatus() {
  const token = process.env.BOT_TOKEN?.trim() ?? '';
  return {
    configured: token.length > 10,
    running: botRunning,
    username: botUsername,
    adminIdsCount: parseAdminIds().length,
  };
}

async function tgCall(method: string, body?: Record<string, unknown>, signal?: AbortSignal) {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) throw new Error('BOT_TOKEN is not configured');
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  const json = (await res.json()) as { ok: boolean; result?: any; description?: string; error_code?: number };
  if (!json.ok) {
    const err = new Error(json.description || `Telegram API error ${method}`) as Error & { errorCode?: number };
    err.errorCode = json.error_code;
    throw err;
  }
  return json.result;
}

export async function pingTelegramBot() {
  const status = getTelegramBotStatus();
  if (!status.configured) {
    return { configured: false, ok: false, username: null, error: 'BOT_TOKEN not set' };
  }
  try {
    const me = await tgCall('getMe');
    botUsername = me?.username ?? null;
    return { configured: true, ok: true, username: botUsername, error: null };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      username: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function weatherEmoji(code: number): string {
  if (code === 0) return '☀️';
  if (code === 1 || code === 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '❄️';
  if (code >= 80 && code <= 82) return '🌧️';
  if (code >= 85 && code <= 86) return '❄️';
  if (code >= 95) return '⛈️';
  return '🌤️';
}

function compassDir(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function mainMenuKeyboard(lang: Language) {
  const labels = {
    uz: ['🌤️ Hozirgi ob-havo', '🕒 Soatlik', '📅 Kunlik', '🌫️ Havo sifati', '💨 Shamol', '☀️ Quyosh', '📍 Hududni tanlash', '🌐 Til'],
    ru: ['🌤️ Сейчас', '🕒 По часам', '📅 На 7 дней', '🌫️ Воздух', '💨 Ветер', '☀️ Солнце', '📍 Выбрать регион', '🌐 Язык'],
    en: ['🌤️ Current', '🕒 Hourly', '📅 Daily', '🌫️ Air Quality', '💨 Wind', '☀️ Sun', '📍 Select Region', '🌐 Language'],
  }[lang];

  return {
    inline_keyboard: [
      [{ text: labels[0], callback_data: 'wx:current' }],
      [
        { text: labels[1], callback_data: 'wx:hourly' },
        { text: labels[2], callback_data: 'wx:daily' },
      ],
      [
        { text: labels[3], callback_data: 'wx:aqi' },
        { text: labels[4], callback_data: 'wx:wind' },
      ],
      [{ text: labels[5], callback_data: 'wx:sun' }],
      [
        { text: labels[6], callback_data: 'loc:regions' },
        { text: labels[7], callback_data: 'set:lang' },
      ],
    ],
  };
}

function buildRegionsKeyboard(lang: Language) {
  const { regions } = getLocations();
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < regions.length; i += 2) {
    const pair = regions.slice(i, i + 2).map((r) => ({
      text: lang === 'ru' ? r.name_ru : lang === 'en' ? r.name_en : r.name_uz,
      callback_data: `loc:r:${r.id}`,
    }));
    rows.push(pair);
  }
  rows.push([{ text: '⬅️ Menu', callback_data: 'menu:home' }]);
  return { inline_keyboard: rows };
}

async function handleMessage(msg: any) {
  const chatId = msg.chat?.id;
  const from = msg.from;
  if (!chatId || !from) return;

  const tgId = Number(from.id);
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(' ') || 'User';
  const username = from.username || null;
  const user = upsertUser({
    id: `tg_${tgId}`,
    source: 'telegram',
    telegramId: tgId,
    username,
    fullName,
  });

  const text = String(msg.text || '').trim();

  if (msg.location) {
    const nearest = findNearestLocation(Number(msg.location.latitude), Number(msg.location.longitude));
    const dName = user.language === 'ru' ? nearest.district.name_ru : user.language === 'en' ? nearest.district.name_en : nearest.district.name_uz;
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `📍 ${dName} (${nearest.distanceKm} km)`,
      reply_markup: {
        inline_keyboard: [
          [{ text: '✅ Confirm', callback_data: `loc:d:${nearest.region.id}:${nearest.district.id}` }],
          [{ text: '📍 Regions', callback_data: 'loc:regions' }],
        ],
      },
    });
    return;
  }

  if (text === '/admin') {
    const admins = parseAdminIds();
    if (!admins.includes(tgId)) {
      await tgCall('sendMessage', { chat_id: chatId, text: '⛔ Access denied.' });
      return;
    }
    const users = getStoreUsers();
    const tgUsers = users.filter((u) => u.source === 'telegram').length;
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `🛡️ <b>MeteoUZ Admin</b>\n\n👥 Total users: <b>${users.length}</b>\n📱 Telegram users: <b>${tgUsers}</b>\n🌐 Web users: <b>${users.length - tgUsers}</b>`,
      parse_mode: 'HTML',
    });
    return;
  }

  const welcome = {
    uz: `🌤️ <b>MeteoUZ'ga xush kelibsiz!</b>\n\nO‘zbekiston bo‘yicha aniq va batafsil ob-havo ma’lumotlarini bir joyda kuzating.`,
    ru: `🌤️ <b>Добро пожаловать в MeteoUZ!</b>\n\nТочный и подробный прогноз погоды по всем регионам Узбекистана.`,
    en: `🌤️ <b>Welcome to MeteoUZ!</b>\n\nAccurate weather forecasts across all regions of Uzbekistan.`,
  }[user.language];

  await tgCall('sendMessage', {
    chat_id: chatId,
    text: welcome,
    parse_mode: 'HTML',
    reply_markup: mainMenuKeyboard(user.language),
  });
}

async function handleCallback(cq: any) {
  const data = String(cq.data || '');
  const chatId = cq.message?.chat?.id;
  const messageId = cq.message?.message_id;
  const tgId = Number(cq.from?.id);
  if (!chatId || !messageId) return;

  await tgCall('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
  const user =
    findUserByIdOrTelegram(`tg_${tgId}`, tgId) ||
    upsertUser({
      id: `tg_${tgId}`,
      source: 'telegram',
      telegramId: tgId,
      username: cq.from?.username || null,
      fullName: cq.from?.first_name || 'User',
    });

  if (data === 'menu:home') {
    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: '🌤️ <b>MeteoUZ</b>',
      parse_mode: 'HTML',
      reply_markup: mainMenuKeyboard(user.language),
    });
    return;
  }

  if (data === 'set:lang') {
    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: '🌐 Choose language / Tilni tanlang:',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '🇺🇿 O‘zbekcha', callback_data: 'lang:uz' },
            { text: '🇷🇺 Русский', callback_data: 'lang:ru' },
            { text: '🇬🇧 English', callback_data: 'lang:en' },
          ],
          [{ text: '⬅️ Back', callback_data: 'menu:home' }],
        ],
      },
    });
    return;
  }

  if (data.startsWith('lang:')) {
    const newLang = data.split(':')[1] as Language;
    if (['uz', 'ru', 'en'].includes(newLang)) {
      upsertUser({ id: user.id, source: 'telegram', telegramId: tgId, language: newLang });
      await tgCall('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: '✅ MeteoUZ',
        reply_markup: mainMenuKeyboard(newLang),
      });
    }
    return;
  }

  if (data === 'loc:regions') {
    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: '📍 Select region:',
      reply_markup: buildRegionsKeyboard(user.language),
    });
    return;
  }

  if (data.startsWith('loc:r:')) {
    const regionId = Number(data.split(':')[2]);
    const { region } = findRegionAndDistrict(regionId, null);
    if (!region) return;
    const rows: Array<Array<{ text: string; callback_data: string }>> = [];
    for (let i = 0; i < region.districts.length; i += 2) {
      rows.push(
        region.districts.slice(i, i + 2).map((d) => ({
          text: user.language === 'ru' ? d.name_ru : user.language === 'en' ? d.name_en : d.name_uz,
          callback_data: `loc:d:${region.id}:${d.id}`,
        })),
      );
    }
    rows.push([{ text: '⬅️ Back', callback_data: 'loc:regions' }]);
    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: `📍 ${region.name_uz}`,
      reply_markup: { inline_keyboard: rows },
    });
    return;
  }

  if (data.startsWith('loc:d:')) {
    const parts = data.split(':');
    const regionId = Number(parts[2]);
    const districtId = Number(parts[3]);
    const { district } = findRegionAndDistrict(regionId, districtId);
    if (!district) return;
    upsertUser({
      id: user.id,
      source: 'telegram',
      telegramId: tgId,
      regionId,
      districtId,
      latitude: district.latitude,
      longitude: district.longitude,
    });
    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: `✅ <b>${district.name_uz}</b>`,
      parse_mode: 'HTML',
      reply_markup: mainMenuKeyboard(user.language),
    });
    return;
  }

  if (data.startsWith('wx:')) {
    const view = data.split(':')[1];
    const { district } = findRegionAndDistrict(user.regionId, user.districtId);
    const place = district
      ? user.language === 'ru'
        ? district.name_ru
        : user.language === 'en'
          ? district.name_en
          : district.name_uz
      : 'Tashkent';

    const wx = await getWeatherForCoords(user.latitude, user.longitude);
    const c = wx.current;
    let body = '';

    if (view === 'current') {
      body =
        `${weatherEmoji(c.weatherCode)} <b>${place}</b>\n` +
        `🌡️ <b>${Math.round(c.temperature)}°C</b> (feels ${Math.round(c.apparentTemperature)}°C)\n` +
        `💧 Humidity: ${Math.round(c.humidity)}%\n` +
        `💨 Wind: ${Math.round(c.windSpeed)} km/h ${compassDir(c.windDirection)}\n` +
        `🔽 Pressure: ${Math.round(c.pressure)} hPa\n` +
        `☁️ Cloud cover: ${Math.round(c.cloudCover)}%`;
    } else if (view === 'hourly') {
      const lines = wx.hourly
        .slice(0, 12)
        .map((h) => `${h.time.slice(11, 16)} — ${weatherEmoji(h.weatherCode)} <b>${Math.round(h.temperature)}°C</b> · ${h.precipitationProbability}%`);
      body = `🕒 <b>${place} — 12h</b>\n\n${lines.join('\n')}`;
    } else if (view === 'daily') {
      const lines = wx.daily
        .slice(0, 7)
        .map((d) => `${d.date} — ${weatherEmoji(d.weatherCode)} <b>${Math.round(d.tempMax)}° / ${Math.round(d.tempMin)}°</b> · ${d.precipitationProbabilityMax}%`);
      body = `📅 <b>${place} — 7d</b>\n\n${lines.join('\n')}`;
    } else if (view === 'aqi') {
      if (wx.airQuality && wx.airQuality.usAqi !== null) {
        body =
          `🌫️ <b>${place} — Air Quality</b>\n\n` +
          `US AQI: <b>${wx.airQuality.usAqi}</b>\n` +
          `PM2.5: ${wx.airQuality.pm25 ?? '—'} µg/m³\n` +
          `PM10: ${wx.airQuality.pm10 ?? '—'} µg/m³\n` +
          `O₃: ${wx.airQuality.ozone ?? '—'} µg/m³\n` +
          `NO₂: ${wx.airQuality.nitrogenDioxide ?? '—'} µg/m³`;
      } else {
        body = `🌫️ Air quality data is currently unavailable for ${place}.`;
      }
    } else if (view === 'wind') {
      body =
        `💨 <b>${place} — Wind</b>\n\n` +
        `Speed: <b>${Math.round(c.windSpeed)} km/h</b>\n` +
        `Gusts: <b>${Math.round(c.windGusts)} km/h</b>\n` +
        `Direction: <b>${compassDir(c.windDirection)} (${Math.round(c.windDirection)}°)</b>`;
    } else if (view === 'sun') {
      const d0 = wx.daily[0];
      body =
        `☀️ <b>${place} — Sun</b>\n\n` +
        `Sunrise: <b>${d0?.sunrise?.slice(11, 16) ?? '—'}</b>\n` +
        `Sunset: <b>${d0?.sunset?.slice(11, 16) ?? '—'}</b>\n` +
        `UV max: <b>${d0?.uvIndexMax ?? '—'}</b>`;
    }

    await tgCall('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: body,
      parse_mode: 'HTML',
      reply_markup: mainMenuKeyboard(user.language),
    });
  }
}

export async function startTelegramBotIfConfigured() {
  const token = process.env.BOT_TOKEN?.trim() ?? '';
  if (token.length < 10) return;

  try {
    const me = await tgCall('getMe');
    botUsername = me?.username ?? null;
    botRunning = true;
    pollingAbort = new AbortController();
    void pollLoop(pollingAbort.signal);
    console.log(`MeteoUZ Telegram bot active as @${botUsername}`);
  } catch (err) {
    botRunning = false;
    recordErrorLog('telegram-bot-init', err instanceof Error ? err.message : String(err));
  }
}

async function pollLoop(signal: AbortSignal) {
  while (!signal.aborted) {
    try {
      const updates = await tgCall('getUpdates', { offset: lastOffset, timeout: 25 }, signal);
      if (Array.isArray(updates)) {
        for (const u of updates) {
          lastOffset = u.update_id + 1;
          if (u.message) {
            await handleMessage(u.message).catch((e) => recordErrorLog('tg-message', String(e)));
          } else if (u.callback_query) {
            await handleCallback(u.callback_query).catch((e) => recordErrorLog('tg-callback', String(e)));
          }
        }
      }
    } catch (err) {
      if (signal.aborted) break;
      recordErrorLog('tg-poll', err instanceof Error ? err.message : String(err));
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
  botRunning = false;
}

export async function broadcastTelegramMessage(message: string): Promise<{
  sent: number;
  failed: number;
  blocked: number;
  telegramReady: boolean;
}> {
  const status = getTelegramBotStatus();
  const tgUsers = getStoreUsers().filter((u) => u.source === 'telegram' && u.telegramId != null && !u.isBlocked);
  if (!status.configured) {
    return { sent: 0, failed: 0, blocked: 0, telegramReady: false };
  }

  let sent = 0;
  let failed = 0;
  let blocked = 0;

  for (const user of tgUsers) {
    try {
      await tgCall('sendMessage', {
        chat_id: user.telegramId,
        text: message,
        parse_mode: 'HTML',
      });
      sent++;
      recordNotificationLog(user.id, user.username ? `@${user.username}` : user.fullName, 'broadcast', message, 'sent');
    } catch (err: any) {
      const code = err?.errorCode;
      if (code === 403) {
        blocked++;
        markTelegramUserBlocked(user.telegramId!, true);
        recordNotificationLog(user.id, user.username ? `@${user.username}` : user.fullName, 'broadcast', message, 'blocked');
      } else {
        failed++;
        recordNotificationLog(user.id, user.username ? `@${user.username}` : user.fullName, 'broadcast', message, 'failed');
      }
    }
    // Rate-limit safe delay (~20 msgs/sec)
    await new Promise((r) => setTimeout(r, 50));
  }

  return { sent, failed, blocked, telegramReady: true };
}
