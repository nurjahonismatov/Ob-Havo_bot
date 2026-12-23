from aiogram import F, Router
from aiogram.types import BufferedInputFile, CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup

from app.database.models import User
from app.keyboards.menus import back_to_menu_keyboard
from app.services.chart_service import render_daily_temp_chart
from app.services.weather_api import WeatherAPIError, weather_api
from app.utils.i18n import localize_place, t
from app.utils.weather_codes import weather_meta

router = Router()


@router.callback_query(F.data == "wx:daily")
async def cb_daily_forecast(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    d = wx["daily"]
    png = render_daily_temp_chart(place, d["time"], d["temperature_2m_max"], d["temperature_2m_min"])

    lines = [f"📅 <b>{place} — 14 kunlik prognoz</b>\n"]
    buttons: list[list[InlineKeyboardButton]] = []
    for i in range(min(14, len(d["time"]))):
        emoji, _ = weather_meta(d["weather_code"][i], lang)
        lines.append(
            f"{d['time'][i][5:]} — {emoji} <b>{d['temperature_2m_max'][i]:.0f}° / {d['temperature_2m_min'][i]:.0f}°</b> · 🌧 {d['precipitation_probability_max'][i]}%"
        )
        if i < 7:
            buttons.append([InlineKeyboardButton(text=f"{d['time'][i][5:]} {emoji}", callback_data=f"wx:day:{i}")])
    buttons.append([InlineKeyboardButton(text=t("btn_back", lang), callback_data="menu:home")])

    await call.message.answer_photo(
        BufferedInputFile(png, filename="daily.png"),
        caption="\n".join(lines),
        reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons),
    )


@router.callback_query(F.data.startswith("wx:day:"))
async def cb_day_detail(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    idx = int(call.data.split(":")[2])
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    d = wx["daily"]
    if idx >= len(d["time"]):
        return
    emoji, cond = weather_meta(d["weather_code"][idx], lang)
    text = (
        f"📅 <b>{place} — {d['time'][idx]}</b>\n"
        f"{emoji} {cond}\n\n"
        f"🌡️ Max / Min: <b>{d['temperature_2m_max'][idx]:.1f}° / {d['temperature_2m_min'][idx]:.1f}°C</b>\n"
        f"🌧️ Yog‘in ehtimoli: <b>{d['precipitation_probability_max'][idx]}%</b> ({d['precipitation_sum'][idx]:.1f} mm)\n"
        f"💨 Shamol (max): <b>{d['wind_speed_10m_max'][idx]:.0f} km/s</b>\n"
        f"☀️ Quyosh: <b>{d['sunrise'][idx][11:16]} — {d['sunset'][idx][11:16]}</b>"
    )
    await call.message.answer(text, reply_markup=back_to_menu_keyboard(lang))
