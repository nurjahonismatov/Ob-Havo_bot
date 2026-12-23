from __future__ import annotations

import json
import time
from typing import Any

from config import settings

try:
    import redis.asyncio as aioredis
except ImportError:  # pragma: no cover
    aioredis = None


class CacheService:
    """TTL cache supporting Redis (when REDIS_URL is configured) or in-memory fallback with stale reads."""

    def __init__(self, ttl_seconds: int = settings.CACHE_TTL_SECONDS):
        self.ttl = ttl_seconds
        self._memory: dict[str, tuple[float, Any]] = {}
        self._redis = None
        if settings.REDIS_URL and aioredis is not None:
            self._redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)

    async def get(self, key: str, allow_stale: bool = False) -> tuple[Any | None, int]:
        now = time.time()
        if self._redis is not None:
            try:
                raw = await self._redis.get(key)
                if raw:
                    entry = json.loads(raw)
                    age = int(now - entry["ts"])
                    if age <= self.ttl or allow_stale:
                        return entry["data"], age // 60
            except Exception:
                pass

        if key in self._memory:
            ts, data = self._memory[key]
            age = int(now - ts)
            if age <= self.ttl or allow_stale:
                return data, age // 60
        return None, 0

    async def set(self, key: str, data: Any) -> None:
        now = time.time()
        self._memory[key] = (now, data)
        if self._redis is not None:
            try:
                payload = json.dumps({"ts": now, "data": data})
                await self._redis.set(key, payload, ex=self.ttl * 6)
            except Exception:
                pass


cache_service = CacheService()
