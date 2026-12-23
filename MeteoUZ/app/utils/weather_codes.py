def weather_meta(code: int, lang: str = "uz") -> tuple[str, str]:
    labels = {
        "clear": {"uz": "Quyoshli", "ru": "Ясно", "en": "Clear sky"},
        "partly": {"uz": "Qisman bulutli", "ru": "Переменная облачность", "en": "Partly cloudy"},
        "cloud": {"uz": "Bulutli", "ru": "Пасмурно", "en": "Cloudy"},
        "fog": {"uz": "Tumanli", "ru": "Туман", "en": "Foggy"},
        "rain": {"uz": "Yomg‘irli", "ru": "Дождь", "en": "Rain"},
        "snow": {"uz": "Qorli", "ru": "Снег", "en": "Snow"},
        "storm": {"uz": "Momaqaldiroqli", "ru": "Гроза", "en": "Thunderstorm"},
    }
    if code == 0:
        key, emoji = "clear", "☀️"
    elif code in (1, 2):
        key, emoji = "partly", "🌤️"
    elif code == 3:
        key, emoji = "cloud", "☁️"
    elif code in (45, 48):
        key, emoji = "fog", "🌫️"
    elif 51 <= code <= 67 or 80 <= code <= 82:
        key, emoji = "rain", "🌧️"
    elif 71 <= code <= 77 or code in (85, 86):
        key, emoji = "snow", "❄️"
    elif code >= 95:
        key, emoji = "storm", "⛈️"
    else:
        key, emoji = "partly", "🌤️"
    return emoji, labels[key].get(lang, labels[key]["uz"])


def compass_dir(deg: float, lang: str = "uz") -> str:
    dirs = {
        "uz": ["Shimol", "Sh.Sharq", "Sharq", "J.Sharq", "Janub", "J.G‘arb", "G‘arb", "Sh.G‘arb"],
        "ru": ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"],
        "en": ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
    }
    idx = round(((deg % 360) + 360) % 360 / 45) % 8
    return dirs.get(lang, dirs["uz"])[idx]


def aqi_status(aqi: int | None, lang: str = "uz") -> str:
    if aqi is None:
        return {"uz": "Ma’lumot yo‘q", "ru": "Нет данных", "en": "Unavailable"}.get(lang, "N/A")
    if aqi <= 50:
        return {"uz": "🟢 Yaxshi", "ru": "🟢 Хорошее", "en": "🟢 Good"}.get(lang, "🟢 Good")
    if aqi <= 100:
        return {"uz": "🟡 O‘rtacha", "ru": "🟡 Умеренное", "en": "🟡 Moderate"}.get(lang, "🟡 Moderate")
    if aqi <= 150:
        return {"uz": "🟠 Sezgir guruhlar uchun noqulay", "ru": "🟠 Вредно для чувствительных", "en": "🟠 Unhealthy for sensitive groups"}.get(lang, "🟠 Sensitive")
    if aqi <= 200:
        return {"uz": "🔴 Nosog‘lom", "ru": "🔴 Вредное", "en": "🔴 Unhealthy"}.get(lang, "🔴 Unhealthy")
    return {"uz": "🟣 Juda nosog‘lom", "ru": "🟣 Очень вредное", "en": "🟣 Very unhealthy"}.get(lang, "🟣 Very unhealthy")
