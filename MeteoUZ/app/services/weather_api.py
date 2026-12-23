from __future__ import annotations

from datetime import date, timedelta
from typing import Any
import httpx

from config import settings
from app.services.cache_service import cache_service

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"


class WeatherAPIError(Exception):
    pass


class WeatherAPIService:
    """Async Open-Meteo Forecast, Air Quality, and Historical Archive client with retries and stale cache fallback."""

    def __init__(self, timeout: float = settings.HTTP_TIMEOUT_SECONDS):
        self.timeout = timeout

    async def _get_json(self, url: str, params: dict[str, Any], retries: int = 2) -> dict[str, Any]:
        last_exc: Exception | None = None
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            for _ in range(retries + 1):
                try:
                    resp = await client.get(url, params=params)
                    resp.raise_for_status()
                    return resp.json()
                except Exception as exc:
                    last_exc = exc
        raise WeatherAPIError(f"API request failed: {last_exc}")

    async def get_weather(self, lat: float, lon: float) -> dict[str, Any]:
        key = f"wx:{lat:.2f}:{lon:.2f}"
        cached, age_min = await cache_service.get(key)
        if cached is not None:
            return {**cached, "is_stale": False, "cache_age_min": age_min}

        params = {
            "latitude": round(lat, 4),
            "longitude": round(lon, 4),
            "current": (
                "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
                "precipitation,rain,snowfall,weather_code,cloud_cover,surface_pressure,"
                "wind_speed_10m,wind_direction_10m,wind_gusts_10m"
            ),
            "hourly": (
                "temperature_2m,relative_humidity_2m,apparent_temperature,"
                "precipitation_probability,precipitation,rain,snowfall,weather_code,"
                "cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index"
            ),
            "daily": (
                "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,"
                "daylight_duration,uv_index_max,precipitation_sum,rain_sum,snowfall_sum,"
                "precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,"
                "wind_direction_10m_dominant,relative_humidity_2m_mean"
            ),
            "timezone": settings.DEFAULT_TIMEZONE,
            "forecast_days": 14,
        }

        try:
            data = await self._get_json(FORECAST_URL, params)
            await cache_service.set(key, data)
            return {**data, "is_stale": False, "cache_age_min": 0}
        except WeatherAPIError:
            stale, stale_age = await cache_service.get(key, allow_stale=True)
            if stale is not None:
                return {**stale, "is_stale": True, "cache_age_min": stale_age}
            raise

    async def get_air_quality(self, lat: float, lon: float) -> dict[str, Any] | None:
        key = f"aq:{lat:.2f}:{lon:.2f}"
        cached, _ = await cache_service.get(key)
        if cached is not None:
            return cached

        params = {
            "latitude": round(lat, 4),
            "longitude": round(lon, 4),
            "current": "us_aqi,european_aqi,pm10,pm2_5,ozone,nitrogen_dioxide",
            "timezone": settings.DEFAULT_TIMEZONE,
        }
        try:
            data = await self._get_json(AIR_QUALITY_URL, params, retries=1)
            await cache_service.set(key, data)
            return data
        except WeatherAPIError:
            stale, _ = await cache_service.get(key, allow_stale=True)
            return stale

    async def get_historical_month_baseline(self, lat: float, lon: float) -> dict[str, Any]:
        """Fetches same 30-day window from last year for honest monthly climate comparison."""
        key = f"climate:{lat:.2f}:{lon:.2f}"
        cached, _ = await cache_service.get(key)
        if cached is not None:
            return cached

        today = date.today()
        start_d = date(today.year - 1, today.month, min(today.day, 28))
        end_d = start_d + timedelta(days=29)
        params = {
            "latitude": round(lat, 4),
            "longitude": round(lon, 4),
            "start_date": start_d.isoformat(),
            "end_date": end_d.isoformat(),
            "daily": "temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max",
            "timezone": settings.DEFAULT_TIMEZONE,
        }
        data = await self._get_json(ARCHIVE_URL, params, retries=1)
        await cache_service.set(key, data)
        return data

    async def check_health(self) -> dict[str, bool]:
        ok_weather = False
        ok_aq = False
        try:
            await self._get_json(FORECAST_URL, {"latitude": 41.31, "longitude": 69.28, "current": "temperature_2m"}, retries=0)
            ok_weather = True
        except WeatherAPIError:
            pass
        try:
            await self._get_json(AIR_QUALITY_URL, {"latitude": 41.31, "longitude": 69.28, "current": "us_aqi"}, retries=0)
            ok_aq = True
        except WeatherAPIError:
            pass
        return {"open_meteo_forecast": ok_weather, "open_meteo_air_quality": ok_aq}


weather_api = WeatherAPIService()
