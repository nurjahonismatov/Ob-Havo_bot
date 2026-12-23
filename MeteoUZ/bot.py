import asyncio
import logging
from logging.handlers import RotatingFileHandler

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

from config import settings
from app.database.seed import seed_uzbekistan_locations
from app.database.session import async_session_factory
from app.handlers import admin, alerts, daily, hourly, locations, monthly, settings as settings_handler, start, weather
from app.middlewares.db_user import DbUserMiddleware
from app.scheduler.tasks import start_scheduler


def setup_logging() -> None:
    log_file = settings.logs_dir / "meteouz.log"
    logging.basicConfig(
        level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        handlers=[
            logging.StreamHandler(),
            RotatingFileHandler(log_file, maxBytes=5_000_000, backupCount=3, encoding="utf-8"),
        ],
    )


async def main() -> None:
    setup_logging()
    logger = logging.getLogger("meteouz")

    async with async_session_factory() as session:
        reg_added, dist_added = await seed_uzbekistan_locations(session)
        logger.info("Seed complete: +%s regions, +%s districts", reg_added, dist_added)

    bot = Bot(
        token=settings.BOT_TOKEN,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dp = Dispatcher()
    dp.update.outer_middleware(DbUserMiddleware())

    for r in (
        start.router,
        admin.router,
        locations.router,
        weather.router,
        hourly.router,
        daily.router,
        monthly.router,
        alerts.router,
        settings_handler.router,
    ):
        dp.include_router(r)

    scheduler = start_scheduler(bot)
    logger.info("MeteoUZ bot started with APScheduler (Asia/Tashkent)")
    try:
        await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    finally:
        scheduler.shutdown(wait=False)
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
