from statistics import mean
from aiogram import F, Router
from aiogram.types import CallbackQuery

from app.database.models import User
from app.keyboards.menus import back_to_menu_keyboard
from app.services.weather_api import WeatherAPIError, weather_api
from app.utils.i18n import localize_place, t

router = Router()


@router.callback_query(F.data == "wx:monthly")
async def cb_monthly_trends(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        baseline = await weather_api.get_historical_month_baseline(
            db_user.latitude or 41.3111, db_user.longitude or 69.2797
        )
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    d = baseline.get("daily", {})
    means = d.get("temperature_2m_mean", [])
    highs = d.get("temperature_2m_max", [])
    lows = d.get("temperature_2m_min", [])
    precip = d.get("precipitation_sum", [])
    winds = d.get("wind_speed_10m_max", [])

    rainy_days = sum(1 for p in precip if p and p >= 0.5)
    start = d.get("time", [""])[0]
    end = d.get("time", [""])[-1]

    text = (
        f"🗓️ <b>{place} — Oylik iqlim tendensiyasi</b>\n\n"
        f"{t('monthly_note', lang)}\n\n"
        f"📊 <b>Tarixiy davr:</b> {start} — {end}\n"
        f"🌡️ O‘rtacha harorat: <b>{mean(means):.1f}°C</b>\n"
        f"🔥 Eng issiq kun: <b>{max(highs):.1f}°C</b>\n"
        f"❄️ Eng sovuq kecha: <b>{min(lows):.1f}°C</b>\n"
        f"🌧️ Jami yog‘in: <b>{sum(precip):.1f} mm</b> ({rainy_days} kun)\n"
        f"💨 O‘rtacha max shamol: <b>{mean(winds):.1f} km/s</b>"
    )
    await call.message.edit_text(text, reply_markup=back_to_menu_keyboard(lang))
