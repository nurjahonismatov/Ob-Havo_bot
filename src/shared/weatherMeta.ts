import type { Language } from './types.ts';

export function weatherInfo(code: number, lang: Language): { emoji: string; label: string; kind: 'clear' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' } {
  const labels: Record<string, Record<Language, string>> = {
    clear: { uz: 'Quyoshli', ru: 'Ясно', en: 'Clear sky' },
    mostlyClear: { uz: 'Asosan ochiq', ru: 'Преимущественно ясно', en: 'Mainly clear' },
    partly: { uz: 'Qisman bulutli', ru: 'Переменная облачность', en: 'Partly cloudy' },
    overcast: { uz: 'Bulutli', ru: 'Пасмурно', en: 'Overcast' },
    fog: { uz: 'Tumanli', ru: 'Туман', en: 'Foggy' },
    drizzle: { uz: 'Mayda yomg‘ir', ru: 'Морось', en: 'Drizzle' },
    rainLight: { uz: 'Yengil yomg‘ir', ru: 'Небольшой дождь', en: 'Light rain' },
    rain: { uz: 'Yomg‘irli', ru: 'Дождь', en: 'Rain' },
    rainHeavy: { uz: 'Kuchli yomg‘ir', ru: 'Сильный дождь', en: 'Heavy rain' },
    snowLight: { uz: 'Yengil qor', ru: 'Небольшой снег', en: 'Light snow' },
    snow: { uz: 'Qorli', ru: 'Снег', en: 'Snow' },
    snowHeavy: { uz: 'Kuchli qor', ru: 'Сильный снег', en: 'Heavy snow' },
    storm: { uz: 'Momaqaldiroqli', ru: 'Гроза', en: 'Thunderstorm' },
  };

  if (code === 0) return { emoji: '☀️', label: labels.clear[lang], kind: 'clear' };
  if (code === 1) return { emoji: '🌤️', label: labels.mostlyClear[lang], kind: 'partly' };
  if (code === 2) return { emoji: '🌤️', label: labels.partly[lang], kind: 'partly' };
  if (code === 3) return { emoji: '☁️', label: labels.overcast[lang], kind: 'cloud' };
  if (code === 45 || code === 48) return { emoji: '🌫️', label: labels.fog[lang], kind: 'fog' };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', label: labels.drizzle[lang], kind: 'rain' };
  if (code === 61 || code === 80) return { emoji: '🌧️', label: labels.rainLight[lang], kind: 'rain' };
  if (code === 63 || code === 81 || code === 66) return { emoji: '🌧️', label: labels.rain[lang], kind: 'rain' };
  if (code === 65 || code === 82 || code === 67) return { emoji: '🌧️', label: labels.rainHeavy[lang], kind: 'rain' };
  if (code === 71 || code === 85) return { emoji: '🌨️', label: labels.snowLight[lang], kind: 'snow' };
  if (code === 73 || code === 77) return { emoji: '❄️', label: labels.snow[lang], kind: 'snow' };
  if (code === 75 || code === 86) return { emoji: '❄️', label: labels.snowHeavy[lang], kind: 'snow' };
  if (code >= 95) return { emoji: '⛈️', label: labels.storm[lang], kind: 'storm' };
  return { emoji: '🌤️', label: labels.partly[lang], kind: 'partly' };
}

export function compassDirection(deg: number, lang: Language): string {
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  const map: Record<Language, string[]> = {
    uz: ['Shimol', 'Sh.Sharq', 'Sharq', 'J.Sharq', 'Janub', 'J.G‘arb', 'G‘arb', 'Sh.G‘arb'],
    ru: ['Север', 'СВ', 'Восток', 'ЮВ', 'Юг', 'ЮЗ', 'Запад', 'СЗ'],
    en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  };
  return map[lang][idx];
}

export function aqiLevel(aqi: number | null, lang: Language): {
  label: string;
  colorClass: string;
  bgClass: string;
  dot: string;
} {
  if (aqi == null) {
    return {
      label: { uz: 'Ma’lumot yo‘q', ru: 'Нет данных', en: 'Unavailable' }[lang],
      colorClass: 'text-slate-600',
      bgClass: 'bg-slate-100',
      dot: '⚪',
    };
  }
  if (aqi <= 50) {
    return {
      label: { uz: 'Yaxshi', ru: 'Хорошее', en: 'Good' }[lang],
      colorClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      dot: '🟢',
    };
  }
  if (aqi <= 100) {
    return {
      label: { uz: 'O‘rtacha', ru: 'Умеренное', en: 'Moderate' }[lang],
      colorClass: 'text-amber-700',
      bgClass: 'bg-amber-50',
      dot: '🟡',
    };
  }
  if (aqi <= 150) {
    return {
      label: { uz: 'Sezgir guruhlar uchun noqulay', ru: 'Вредно для чувствительных', en: 'Sensitive groups' }[lang],
      colorClass: 'text-orange-700',
      bgClass: 'bg-orange-50',
      dot: '🟠',
    };
  }
  if (aqi <= 200) {
    return {
      label: { uz: 'Nosog‘lom', ru: 'Вредное', en: 'Unhealthy' }[lang],
      colorClass: 'text-rose-700',
      bgClass: 'bg-rose-50',
      dot: '🔴',
    };
  }
  return {
    label: { uz: 'Juda nosog‘lom', ru: 'Очень вредное', en: 'Very unhealthy' }[lang],
    colorClass: 'text-purple-700',
    bgClass: 'bg-purple-50',
    dot: '🟣',
  };
}

export function uvLevel(uv: number | null, lang: Language): string {
  if (uv == null) return '—';
  if (uv < 3) return { uz: 'Past', ru: 'Низкий', en: 'Low' }[lang];
  if (uv < 6) return { uz: 'O‘rtacha', ru: 'Умеренный', en: 'Moderate' }[lang];
  if (uv < 8) return { uz: 'Yuqori', ru: 'Высокий', en: 'High' }[lang];
  if (uv < 11) return { uz: 'Juda yuqori', ru: 'Очень высокий', en: 'Very high' }[lang];
  return { uz: 'Ekstremal', ru: 'Экстремальный', en: 'Extreme' }[lang];
}

export function windSafetyAdvisory(speedKmh: number, gustKmh: number, lang: Language): {
  level: 'calm' | 'moderate' | 'strong' | 'severe';
  text: string;
} {
  const peak = Math.max(speedKmh, gustKmh);
  if (peak >= 60) {
    return {
      level: 'severe',
      text: {
        uz: 'Xavfli kuchli shamol. Ochiq maydonlarda ehtiyot bo‘ling va daraxtlar tagida turmang.',
        ru: 'Опасный сильный ветер. Избегайте открытых пространств и деревьев.',
        en: 'Dangerous strong wind gusts. Avoid open areas and trees.',
      }[lang],
    };
  }
  if (peak >= 38) {
    return {
      level: 'strong',
      text: {
        uz: 'Kuchli shamol zarbalari kutilmoqda. Tashqi buyumlarni mahkamlang.',
        ru: 'Ожидаются сильные порывы ветра. Закрепите уличные предметы.',
        en: 'Strong wind gusts expected. Secure loose outdoor items.',
      }[lang],
    };
  }
  if (peak >= 20) {
    return {
      level: 'moderate',
      text: {
        uz: 'O‘rtacha shamol. Sayr va kundalik faoliyat uchun qulay.',
        ru: 'Умеренный ветер. Комфортно для прогулок.',
        en: 'Moderate breeze. Comfortable for outdoor activity.',
      }[lang],
    };
  }
  return {
    level: 'calm',
    text: {
      uz: 'Sokin shamol. Xavfsizlik ogohlantirishlari yo‘q.',
      ru: 'Слабый ветер. Предупреждений нет.',
      en: 'Calm conditions. No wind advisories.',
    }[lang],
  };
}

export function formatWeekday(isoDate: string, lang: Language): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const locale = lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'uz-UZ';
  try {
    const out = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d);
    return out.charAt(0).toUpperCase() + out.slice(1);
  } catch {
    return isoDate;
  }
}

export function formatShortDate(isoDate: string, lang: Language): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const locale = lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'uz-UZ';
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(d);
  } catch {
    return isoDate;
  }
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return `${h}s ${m}d`;
}
