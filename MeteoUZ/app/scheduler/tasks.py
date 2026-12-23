from aiogram import Bot
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import pytz

from app.services.notification_service import run_scheduled_notifications


def start_scheduler(bot: Bot) -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler(timezone=pytz.timezone("Asia/Tashkent"))
    scheduler.add_job(
        run_scheduled_notifications,
        trigger="interval",
        minutes=1,
        args=[bot],
        id="meteouz_notifications",
        replace_existing=True,
    )
    scheduler.start()
    return scheduler
