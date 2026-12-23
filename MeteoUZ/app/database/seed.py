import json
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from app.database.models import District, Region


async def seed_uzbekistan_locations(session: AsyncSession) -> tuple[int, int]:
    """Idempotently seeds all 14 Uzbekistan regions and their districts/cities."""
    payload = json.loads(settings.locations_file.read_text(encoding="utf-8"))
    regions_added = 0
    districts_added = 0

    for reg_data in payload["regions"]:
        existing_region = await session.scalar(select(Region).where(Region.id == reg_data["id"]))
        if existing_region is None:
            session.add(
                Region(
                    id=reg_data["id"],
                    code=reg_data["code"],
                    name_uz=reg_data["name_uz"],
                    name_ru=reg_data["name_ru"],
                    name_en=reg_data["name_en"],
                    latitude=reg_data["latitude"],
                    longitude=reg_data["longitude"],
                )
            )
            regions_added += 1

        for dist_data in reg_data["districts"]:
            existing_dist = await session.scalar(select(District).where(District.id == dist_data["id"]))
            if existing_dist is None:
                session.add(
                    District(
                        id=dist_data["id"],
                        region_id=reg_data["id"],
                        name_uz=dist_data["name_uz"],
                        name_ru=dist_data["name_ru"],
                        name_en=dist_data["name_en"],
                        latitude=dist_data["latitude"],
                        longitude=dist_data["longitude"],
                    )
                )
                districts_added += 1

    await session.commit()
    return regions_added, districts_added
