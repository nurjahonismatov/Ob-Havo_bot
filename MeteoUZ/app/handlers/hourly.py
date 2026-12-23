from aiogram import F, Router
from aiogram.types import BufferedInputFile, CallbackQuery

from app.database.models import User
from app.keyboards.menus import back_to_menu_keyboard
from app.services.chart_service import render_hourly_temp_chart
from app.services.weather_api import WeatherAPIError, weather_api
from app.utils.i18n import localize_place, t
from app.utils.weather_codes import weather_meta

router = Router()


@router.callback_query(F.data == "wx:hourly")
async def cb_hourly_forecast(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    h = wx["hourly"]
    times = h["time"][:24]
    temps = h["temperature_2m"][:24]
    codes = h["weather_code"][:24]
    probs = h["precipitation_probability"][:24]
    winds = h["wind_speed_10m"][:24]

    rows = []
    for i in range(0, 24, 2):
        emoji, _ = weather_meta(codes[i], lang)
        rows.append(
            f"{times[i][11:16]} — {emoji} <b>{temps[i]:+.0f}°C</b> · 🌧 {probs[i]}% · 💨 {winds[i]:.0f} km/s"
        )

    png = render_hourly_temp_chart(place, times, temps)
    caption = f"🕒 <b>{place} — Soatlik prognoz (24s)</b>\n\n" + "\n".join(rows)
    await call.message.answer_photo(
        BufferedInputFile(png, filename="hourly.png"),
        caption=caption,
        reply_markup=back_to_menu_keyboard(lang),
    )
