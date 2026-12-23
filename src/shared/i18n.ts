import type { Language } from './types.ts';

export const UI_COPY: Record<Language, {
  tagline: string;
  navWeather: string;
  navFavorites: string;
  navAlerts: string;
  navBot: string;
  navAdmin: string;
  changeLocation: string;
  detectGps: string;
  refresh: string;
  feelsLike: string;
  humidity: string;
  wind: string;
  pressure: string;
  precipProb: string;
  uvIndex: string;
  cloudCover: string;
  tabOverview: string;
  tabHourly: string;
  tabDaily: string;
  tabMonthly: string;
  tabPrecip: string;
  tabWind: string;
  tabSun: string;
  tabAqi: string;
  staleWarning: string;
  addFavorite: string;
  savedFavorite: string;
  searchPlaceholder: string;
  downloadZip: string;
  noFavoritesTitle: string;
  noFavoritesBody: string;
  saveChanges: string;
  savedSuccess: string;
  sunrise: string;
  sunset: string;
  daylight: string;
  nextSunrise: string;
  forecastLabel: string;
  historicalLabel: string;
  gusts: string;
  direction: string;
  maxWind: string;
  rainProb: string;
  rainAmount: string;
  snowAmount: string;
}> = {
  uz: {
    tagline: 'O‘zbekiston ob-havosi — doimo xabardor!',
    navWeather: 'Ob-havo',
    navFavorites: 'Sevimli hududlar',
    navAlerts: 'Bildirishnomalar',
    navBot: 'Telegram bot',
    navAdmin: 'Admin panel',
    changeLocation: 'Hududni o‘zgartirish',
    detectGps: 'GPS orqali',
    refresh: 'Yangilash',
    feelsLike: 'His qilinishi',
    humidity: 'Namlik',
    wind: 'Shamol',
    pressure: 'Bosim',
    precipProb: 'Yog‘in ehtimoli',
    uvIndex: 'UV indeksi',
    cloudCover: 'Bulutlilik',
    tabOverview: 'Umumiy',
    tabHourly: 'Soatlik',
    tabDaily: '14 kunlik',
    tabMonthly: 'Oylik tendensiya',
    tabPrecip: 'Yog‘ingarchilik',
    tabWind: 'Shamol',
    tabSun: 'Quyosh',
    tabAqi: 'Havo sifati',
    staleWarning: 'API vaqtincha javob bermadi. Keshlangan ma’lumot ko‘rsatilmoqda.',
    addFavorite: 'Sevimlilarga qo‘shish',
    savedFavorite: 'Saqlangan',
    searchPlaceholder: 'Viloyat yoki tuman qidirish...',
    downloadZip: 'Python botni yuklab olish (.zip)',
    noFavoritesTitle: 'Sevimli hududlar yo‘q',
    noFavoritesBody: 'Tez almashish uchun ob-havo sahifasida istalgan tuman yoki shaharni saqlang.',
    saveChanges: 'Sozlamalarni saqlash',
    savedSuccess: 'Saqlandi',
    sunrise: 'Quyosh chiqishi',
    sunset: 'Quyosh botishi',
    daylight: 'Kun davomiyligi',
    nextSunrise: 'Keyingi quyosh chiqishi',
    forecastLabel: 'Real prognoz (Open-Meteo)',
    historicalLabel: 'Tarixiy iqlim statistikasi (o‘tgan yilgi shu davr)',
    gusts: 'Shamol zarbalari',
    direction: 'Yo‘nalish',
    maxWind: 'Maksimal tezlik',
    rainProb: 'Yomg‘ir ehtimoli',
    rainAmount: 'Yomg‘ir miqdori',
    snowAmount: 'Qor miqdori',
  },
  ru: {
    tagline: 'Погода Узбекистана — всегда под рукой!',
    navWeather: 'Погода',
    navFavorites: 'Избранное',
    navAlerts: 'Уведомления',
    navBot: 'Telegram бот',
    navAdmin: 'Админ панель',
    changeLocation: 'Сменить регион',
    detectGps: 'По GPS',
    refresh: 'Обновить',
    feelsLike: 'Ощущается',
    humidity: 'Влажность',
    wind: 'Ветер',
    pressure: 'Давление',
    precipProb: 'Вероятность осадков',
    uvIndex: 'УФ индекс',
    cloudCover: 'Облачность',
    tabOverview: 'Обзор',
    tabHourly: 'По часам',
    tabDaily: '14 дней',
    tabMonthly: 'Тренд месяца',
    tabPrecip: 'Осадки',
    tabWind: 'Ветер',
    tabSun: 'Солнце',
    tabAqi: 'Качество воздуха',
    staleWarning: 'API временно недоступен. Показаны сохранённые данные.',
    addFavorite: 'В избранное',
    savedFavorite: 'Сохранено',
    searchPlaceholder: 'Поиск области или района...',
    downloadZip: 'Скачать Python-бота (.zip)',
    noFavoritesTitle: 'Нет избранных локаций',
    noFavoritesBody: 'Добавьте нужный город или район на вкладке погоды для быстрого переключения.',
    saveChanges: 'Сохранить настройки',
    savedSuccess: 'Сохранено',
    sunrise: 'Восход',
    sunset: 'Закат',
    daylight: 'Световой день',
    nextSunrise: 'До следующего восхода',
    forecastLabel: 'Реальный прогноз (Open-Meteo)',
    historicalLabel: 'Историческая климатология (тот же период прошлого года)',
    gusts: 'Порывы',
    direction: 'Направление',
    maxWind: 'Макс. скорость',
    rainProb: 'Вероятность дождя',
    rainAmount: 'Количество дождя',
    snowAmount: 'Количество снега',
  },
  en: {
    tagline: 'Uzbekistan weather — always informed!',
    navWeather: 'Weather',
    navFavorites: 'Favorites',
    navAlerts: 'Notifications',
    navBot: 'Telegram Bot',
    navAdmin: 'Admin Panel',
    changeLocation: 'Change region',
    detectGps: 'Use GPS',
    refresh: 'Refresh',
    feelsLike: 'Feels like',
    humidity: 'Humidity',
    wind: 'Wind',
    pressure: 'Pressure',
    precipProb: 'Precip chance',
    uvIndex: 'UV index',
    cloudCover: 'Cloud cover',
    tabOverview: 'Overview',
    tabHourly: 'Hourly',
    tabDaily: '14-Day',
    tabMonthly: 'Monthly Trend',
    tabPrecip: 'Precipitation',
    tabWind: 'Wind',
    tabSun: 'Sun & UV',
    tabAqi: 'Air Quality',
    staleWarning: 'API temporarily unreachable. Showing cached data.',
    addFavorite: 'Save location',
    savedFavorite: 'Saved',
    searchPlaceholder: 'Search region or district...',
    downloadZip: 'Download Python Bot (.zip)',
    noFavoritesTitle: 'No favorite locations yet',
    noFavoritesBody: 'Save any city or district from the weather view for quick switching.',
    saveChanges: 'Save settings',
    savedSuccess: 'Saved',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    daylight: 'Daylight',
    nextSunrise: 'Next sunrise',
    forecastLabel: 'Live Forecast (Open-Meteo)',
    historicalLabel: 'Historical Climate Baseline (same window last year)',
    gusts: 'Gusts',
    direction: 'Direction',
    maxWind: 'Max speed',
    rainProb: 'Rain chance',
    rainAmount: 'Rain volume',
    snowAmount: 'Snowfall',
  },
};
