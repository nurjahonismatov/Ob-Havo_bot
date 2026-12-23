from typing import Any, Awaitable, Callable, Dict
from aiogram import BaseMiddleware
from aiogram.types import TelegramObject

from app.database.repositories import UserRepository
from app.database.session import async_session_factory


class DbUserMiddleware(BaseMiddleware):
    """Injects an async SQLAlchemy session and persisted User record into every handler."""

    async def __call__(
        self,
        handler: Callable[[TelegramObject, Dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: Dict[str, Any],
    ) -> Any:
        from_user = data.get("event_from_user")
        async with async_session_factory() as session:
            data["session"] = session
            if from_user is not None:
                repo = UserRepository(session)
                full_name = " ".join(filter(None, [from_user.first_name, from_user.last_name])) or "User"
                data["db_user"] = await repo.get_or_create(
                    telegram_id=from_user.id,
                    full_name=full_name,
                    username=from_user.username,
                )
            return await handler(event, data)
