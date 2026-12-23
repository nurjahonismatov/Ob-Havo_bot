from __future__ import annotations

from datetime import datetime, timedelta, timezone
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database.models import (
    District,
    ErrorLog,
    FavoriteLocation,
    NotificationLog,
    NotificationSettings,
    Region,
    User,
)


class UserRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_or_create(
        self,
        telegram_id: int,
        full_name: str,
        username: str | None = None,
    ) -> User:
        stmt = (
            select(User)
            .options(
                selectinload(User.notification_settings),
                selectinload(User.region),
                selectinload(User.district),
                selectinload(User.favorites),
            )
            .where(User.telegram_id == telegram_id)
        )
        user = await self.session.scalar(stmt)
        now = datetime.now(timezone.utc)
        if user:
            user.full_name = full_name
            user.username = username
            user.last_active_at = now
            user.is_blocked = False
            if user.notification_settings is None:
                user.notification_settings = NotificationSettings(user_id=user.id)
            await self.session.commit()
            return user

        user = User(
            telegram_id=telegram_id,
            full_name=full_name,
            username=username,
            language="uz",
            region_id=1,
            district_id=101,
            latitude=41.3111,
            longitude=69.2797,
            timezone="Asia/Tashkent",
            created_at=now,
            last_active_at=now,
        )
        self.session.add(user)
        await self.session.flush()
        self.session.add(NotificationSettings(user_id=user.id))
        await self.session.commit()
        return await self.get_or_create(telegram_id, full_name, username)

    async def set_location(
        self,
        telegram_id: int,
        region_id: int,
        district_id: int,
        latitude: float,
        longitude: float,
    ) -> None:
        user = await self.session.scalar(select(User).where(User.telegram_id == telegram_id))
        if not user:
            return
        user.region_id = region_id
        user.district_id = district_id
        user.latitude = latitude
        user.longitude = longitude
        await self.session.commit()

    async def set_language(self, telegram_id: int, language: str) -> None:
        if language not in {"uz", "ru", "en"}:
            return
        user = await self.session.scalar(select(User).where(User.telegram_id == telegram_id))
        if user:
            user.language = language
            await self.session.commit()

    async def mark_blocked(self, telegram_id: int, blocked: bool = True) -> None:
        user = await self.session.scalar(select(User).where(User.telegram_id == telegram_id))
        if user:
            user.is_blocked = blocked
            await self.session.commit()

    async def add_favorite(self, user_id: int, name: str, lat: float, lon: float) -> bool:
        exists = await self.session.scalar(
            select(FavoriteLocation).where(
                FavoriteLocation.user_id == user_id,
                FavoriteLocation.latitude == lat,
                FavoriteLocation.longitude == lon,
            )
        )
        if exists:
            return False
        self.session.add(FavoriteLocation(user_id=user_id, name=name, latitude=lat, longitude=lon))
        await self.session.commit()
        return True

    async def remove_favorite(self, user_id: int, favorite_id: int) -> None:
        fav = await self.session.scalar(
            select(FavoriteLocation).where(
                FavoriteLocation.id == favorite_id,
                FavoriteLocation.user_id == user_id,
            )
        )
        if fav:
            await self.session.delete(fav)
            await self.session.commit()

    async def list_all_active(self) -> list[User]:
        stmt = (
            select(User)
            .options(selectinload(User.notification_settings), selectinload(User.district))
            .where(User.is_blocked.is_(False))
        )
        return list((await self.session.scalars(stmt)).all())

    async def get_recent_users(self, limit: int = 25) -> list[User]:
        stmt = (
            select(User)
            .options(selectinload(User.region), selectinload(User.district))
            .order_by(User.last_active_at.desc())
            .limit(limit)
        )
        return list((await self.session.scalars(stmt)).all())

    async def get_admin_stats(self) -> dict:
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        day_ago = now - timedelta(hours=24)

        total = await self.session.scalar(select(func.count(User.id))) or 0
        today = await self.session.scalar(select(func.count(User.id)).where(User.created_at >= today_start)) or 0
        active = await self.session.scalar(select(func.count(User.id)).where(User.last_active_at >= day_ago)) or 0
        blocked = await self.session.scalar(select(func.count(User.id)).where(User.is_blocked.is_(True))) or 0
        notif_on = (
            await self.session.scalar(
                select(func.count(NotificationSettings.id)).where(
                    NotificationSettings.mode != "paused",
                    or_(
                        NotificationSettings.morning_enabled.is_(True),
                        NotificationSettings.evening_enabled.is_(True),
                    ),
                )
            )
            or 0
        )

        region_rows = await self.session.execute(
            select(Region.name_uz, func.count(User.id))
            .join(User, User.region_id == Region.id)
            .group_by(Region.name_uz)
            .order_by(func.count(User.id).desc())
            .limit(10)
        )
        errors_count = await self.session.scalar(select(func.count(ErrorLog.id))) or 0

        return {
            "total": total,
            "today": today,
            "active_24h": active,
            "blocked": blocked,
            "notifications_enabled": notif_on,
            "regions": [(r[0], r[1]) for r in region_rows.all()],
            "errors_count": errors_count,
        }


class LocationRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_regions(self) -> list[Region]:
        return list((await self.session.scalars(select(Region).order_by(Region.id))).all())

    async def list_districts(self, region_id: int) -> list[District]:
        return list(
            (await self.session.scalars(select(District).where(District.region_id == region_id).order_by(District.name_uz))).all()
        )

    async def get_district(self, district_id: int) -> District | None:
        return await self.session.scalar(
            select(District).options(selectinload(District.region)).where(District.id == district_id)
        )

    async def search_districts(self, query: str, limit: int = 12) -> list[District]:
        pattern = f"%{query.strip()}%"
        stmt = (
            select(District)
            .options(selectinload(District.region))
            .where(
                or_(
                    District.name_uz.ilike(pattern),
                    District.name_ru.ilike(pattern),
                    District.name_en.ilike(pattern),
                )
            )
            .limit(limit)
        )
        return list((await self.session.scalars(stmt)).all())

    async def all_districts(self) -> list[District]:
        return list((await self.session.scalars(select(District).options(selectinload(District.region)))).all())


class LogRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def was_sent_recently(self, user_id: int, dedup_key: str) -> bool:
        existing = await self.session.scalar(
            select(NotificationLog.id).where(
                NotificationLog.user_id == user_id,
                NotificationLog.dedup_key == dedup_key,
                NotificationLog.status == "sent",
            )
        )
        return existing is not None

    async def record_notification(
        self,
        user_id: int,
        notification_type: str,
        status: str,
        dedup_key: str | None = None,
    ) -> None:
        self.session.add(
            NotificationLog(
                user_id=user_id,
                notification_type=notification_type,
                dedup_key=dedup_key,
                status=status,
            )
        )
        await self.session.commit()

    async def record_error(self, scope: str, message: str) -> None:
        self.session.add(ErrorLog(scope=scope[:64], message=message[:2000]))
        await self.session.commit()

    async def recent_errors(self, limit: int = 15) -> list[ErrorLog]:
        return list((await self.session.scalars(select(ErrorLog).order_by(ErrorLog.occurred_at.desc()).limit(limit))).all())
