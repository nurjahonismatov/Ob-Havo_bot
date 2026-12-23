from __future__ import annotations

import asyncio
import logging
from datetime import datetime
import pytz
from aiogram import Bot
from aiogram.exceptions import TelegramForbiddenError, TelegramRetryAfter

from app.database.repositories import LogRepository, UserRepository
from app.database.session import async_session_factory
from app.services.weather_api import weather_api
from app.utils.i18n import localize_place
from app.utils.weather_codes import weather_meta

logger = logging.getLogger(__name__)
TASHKENT_TZ = pytz.timezone("Asia/Tashkent")


async def run_scheduled_notifications(bot: Bot) -> None:
    """Checks user notification preferences in Asia/Tashkent and sends deduplicated weather alerts."""
    now_local = datetime.now(TASHKENT_TZ)
    hhmm = now_local.strftime("%H:%M")
    today_key = now_local.strftime("%Y-%m-%d")

    async with async_session_factory() as session:
        user_repo = UserRepository(session)
        log_repo = LogRepository(session)
        users = await user_repo.list_all_active()

        for user in users:
            ns = user.notification_settings
            if ns is None or ns.mode == "paused" or user.latitude is None or user.longitude is None:
                continue

            try:
                wx = await weather_api.get_weather(user.latitude, user.longitude)
            except Exception as exc:
                await log_repo.record_error("scheduler_weather_api", str(exc))
                continue

            place = localize_place(user.district, user.language)
            current = wx.get("current", {})
            daily = wx.get("daily", {})
            temp_now = current.get("temperature_2m", 0)
            code = current.get("weather_code", 0)
            emoji, desc = weather_meta(code, user.language)

            messages_to_send: list[tuple[str, str, str]] = []

            if ns.morning_enabled and ns.mode in {"all", "morning_only"} and ns.morning_time == hhmm:
                dedup = f"morning:{today_key}"
                if not await log_repo.was_sent_recently(user.id, dedup):
                    t_max = daily.get("temperature_2m_max", [0])[0]
                    t_min = daily.get("temperature_2m_min", [0])[0]
                    messages_to_send.append((
                        "morning",
                        dedup,
                        f"🌅 <b>{place}</b>\n{emoji} {desc}\n🌡️ {temp_now:.0f}°C ({t_min:.0f}° / {t_max:.0f}°)",
                    ))

            if ns.evening_enabled and ns.mode in {"all", "evening_only"} and ns.evening_time == hhmm:
                dedup = f"evening:{today_key}"
                if not await log_repo.was_sent_recently(user.id, dedup) and len(daily.get("time", [])) > 1:
                    t_max = daily["temperature_2m_max"][1]
                    t_min = daily["temperature_2m_min"][1]
                    p_prob = daily.get("precipitation_probability_max", [0, 0])[1]
                    messages_to_send.append((
                        "evening",
                        dedup,
                        f"🌙 <b>{place} — Ertangi prognoz</b>\n🌡️ {t_min:.0f}° / {t_max:.0f}°\n🌧️ Yog‘in ehtimoli: {p_prob}%",
                    ))

            # Critical alerts (rain, snow, strong wind, extreme temps)
            if ns.rain_alert and ns.mode in {"all", "critical_only"}:
                if daily.get("precipitation_probability_max", [0])[0] >= 75:
                    dedup = f"rain:{today_key}"
                    if not await log_repo.was_sent_recently(user.id, dedup):
                        messages_to_send.append(("rain_alert", dedup, f"🌧️ <b>{place}</b>: Bugun yomg‘ir ehtimoli yuqori."))

            if ns.wind_alert and ns.mode in {"all", "critical_only"}:
                if current.get("wind_gusts_10m", 0) >= 45:
                    dedup = f"wind:{today_key}"
                    if not await log_repo.was_sent_recently(user.id, dedup):
                        messages_to_send.append(("wind_alert", dedup, f"💨 <b>{place}</b>: Kuchli shamol zarbalari kutilmoqda."))

            if ns.temperature_alert and ns.mode in {"all", "critical_only"}:
                if temp_now >= 40 or temp_now <= -12:
                    dedup = f"temp:{today_key}"
                    if not await log_repo.was_sent_recently(user.id, dedup):
                        messages_to_send.append(("temp_alert", dedup, f"🌡️ <b>{place}</b>: Keskin harorat ({temp_now:.0f}°C)."))

            for n_type, dedup, text in messages_to_send:
                try:
                    await bot.send_message(user.telegram_id, text)
                    await log_repo.record_notification(user.id, n_type, "sent", dedup)
                    await asyncio.sleep(0.05)
                except TelegramForbiddenError:
                    await user_repo.mark_blocked(user.telegram_id, True)
                    await log_repo.record_notification(user.id, n_type, "blocked", dedup)
                except TelegramRetryAfter as retry_err:
                    await asyncio.sleep(retry_err.retry_after)
                except Exception as exc:
                    logger.warning("Notification error for %s: %s", user.telegram_id, exc)
                    await log_repo.record_notification(user.id, n_type, "failed", dedup)
