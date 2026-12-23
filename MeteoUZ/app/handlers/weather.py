from datetime import datetime, timedelta
import pytz
from aiogram import F, Router
from aiogram.types import BufferedInputFile, CallbackQuery

from app.database.models import User
from app.keyboards.menus import back_to_menu_keyboard
from app.services.chart_service import render_precipitation_chart, render_wind_chart
from app.services.weather_api import WeatherAPIError, weather_api
from app.utils.i18n import localize_place, t
from app.utils.weather_codes import aqi_status, compass_dir, weather_meta

router = Router()
TZ = pytz.timezone("Asia/Tashkent")


@router.callback_query(F.data == "wx:current")
async def cb_current_weather(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    c = wx["current"]
    d = wx["daily"]
    h = wx["hourly"]
    emoji, cond = weather_meta(c["weather_code"], lang)
    uv_val = h["uv_index"][0] if h.get("uv_index") else None
    precip_prob = h["precipitation_probability"][0] if h.get("precipitation_probability") else 0

    lines = [
        f"{emoji} <b>{place}</b>",
        f"🌡️ <b>{c['temperature_2m']:.1f}°C</b> ({cond})",
        f"🤔 His qilinishi: <b>{c['apparent_temperature']:.1f}°C</b>",
        f"📉 Min / Max: <b>{d['temperature_2m_min'][0]:.0f}° / {d['temperature_2m_max'][0]:.0f}°C</b>",
        f"💨 Shamol: <b>{c['wind_speed_10m']:.0f} km/s</b> ({compass_dir(c['wind_direction_10m'], lang)})",
        f"💧 Namlik: <b>{c['relative_humidity_2m']:.0f}%</b>",
        f"🔽 Bosim: <b>{c['surface_pressure']:.0f} hPa</b>",
        f"🌧️ Yog‘in ehtimoli: <b>{precip_prob}%</b>",
        f"☀️ UV indeks: <b>{uv_val if uv_val is not None else '—'}</b>",
        f"☁️ Bulutlilik: <b>{c['cloud_cover']:.0f}%</b>",
    ]
    if wx.get("is_stale"):
        lines.append("\n" + t("stale_note", lang, age=wx.get("cache_age_min", 0)))

    await call.message.edit_text("\n".join(lines), reply_markup=back_to_menu_keyboard(lang))


@router.callback_query(F.data == "wx:precip")
async def cb_precipitation(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    h = wx["hourly"]
    d = wx["daily"]
    png = render_precipitation_chart(
        place, h["time"], h["precipitation_probability"], h["precipitation"]
    )
    caption = (
        f"🌧️ <b>{place} — Yog‘ingarchilik</b>\n"
        f"Ehtimol (bugun max): <b>{d['precipitation_probability_max'][0]}%</b>\n"
        f"Yomg‘ir miqdori: <b>{d['rain_sum'][0]:.1f} mm</b>\n"
        f"Qor miqdori: <b>{d['snowfall_sum'][0]:.1f} sm</b>"
    )
    await call.message.answer_photo(
        BufferedInputFile(png, filename="precipitation.png"),
        caption=caption,
        reply_markup=back_to_menu_keyboard(lang),
    )


@router.callback_query(F.data == "wx:wind")
async def cb_wind(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    c = wx["current"]
    h = wx["hourly"]
    d = wx["daily"]
    png = render_wind_chart(place, h["time"], h["wind_speed_10m"], h["wind_gusts_10m"])
    gust = c["wind_gusts_10m"]
    alert = "⚠️ Kuchli shamol zarbalari!" if gust >= 40 else "✅ Xavfsizlik ogohlantirishi yo‘q."
    caption = (
        f"💨 <b>{place} — Shamol</b>\n"
        f"Tezlik: <b>{c['wind_speed_10m']:.0f} km/s</b>\n"
        f"Yo‘nalish: <b>{compass_dir(c['wind_direction_10m'], lang)} ({c['wind_direction_10m']:.0f}°)</b>\n"
        f"Zarbalar (gust): <b>{gust:.0f} km/s</b>\n"
        f"Kunlik max: <b>{d['wind_speed_10m_max'][0]:.0f} km/s</b>\n{alert}"
    )
    await call.message.answer_photo(
        BufferedInputFile(png, filename="wind.png"),
        caption=caption,
        reply_markup=back_to_menu_keyboard(lang),
    )


@router.callback_query(F.data == "wx:sun")
async def cb_sun(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    try:
        wx = await weather_api.get_weather(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    except WeatherAPIError:
        await call.message.edit_text(t("api_error", lang), reply_markup=back_to_menu_keyboard(lang))
        return

    d = wx["daily"]
    sr = d["sunrise"][0][11:16]
    ss = d["sunset"][0][11:16]
    dur_sec = int(d["daylight_duration"][0])
    hours, mins = divmod(dur_sec // 60, 60)
    uv_max = d["uv_index_max"][0]

    now = datetime.now(TZ)
    next_sr_str = d["sunrise"][1] if len(d["sunrise"]) > 1 else d["sunrise"][0]
    next_sr = TZ.localize(datetime.fromisoformat(next_sr_str))
    diff = next_sr - now if next_sr > now else timedelta(0)
    rem_h, rem_m = divmod(int(diff.total_seconds()) // 60, 60)

    text = (
        f"☀️ <b>{place} — Quyosh va UV</b>\n\n"
        f"🌅 Quyosh chiqishi: <b>{sr}</b>\n"
        f"🌇 Quyosh botishi: <b>{ss}</b>\n"
        f"⏱️ Kun davomiyligi: <b>{hours} soat {mins} daq</b>\n"
        f"⏳ Keyingi chiqishgacha: <b>{rem_h} soat {rem_m} daq</b>\n"
        f"🔆 UV indeks (max): <b>{uv_max}</b>"
    )
    await call.message.edit_text(text, reply_markup=back_to_menu_keyboard(lang))


@router.callback_query(F.data == "wx:aqi")
async def cb_air_quality(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    lang = db_user.language
    place = localize_place(db_user.district, lang)
    aq = await weather_api.get_air_quality(db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    if not aq or not aq.get("current") or aq["current"].get("us_aqi") is None:
        await call.message.edit_text(
            f"🌫️ <b>{place}</b>\nHavo sifati ma’lumotlari hozircha mavjud emas.",
            reply_markup=back_to_menu_keyboard(lang),
        )
        return

    c = aq["current"]
    status = aqi_status(c.get("us_aqi"), lang)
    text = (
        f"🌫️ <b>{place} — Havo sifati</b>\n\n"
        f"Daraja: <b>{status}</b>\n"
        f"US AQI: <b>{c.get('us_aqi')}</b>\n"
        f"PM2.5: <b>{c.get('pm2_5', '—')} µg/m³</b>\n"
        f"PM10: <b>{c.get('pm10', '—')} µg/m³</b>\n"
        f"Ozon (O₃): <b>{c.get('ozone', '—')} µg/m³</b>\n"
        f"NO₂: <b>{c.get('nitrogen_dioxide', '—')} µg/m³</b>"
    )
    await call.message.edit_text(text, reply_markup=back_to_menu_keyboard(lang))
