from aiogram import F, Router
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import User
from app.database.repositories import UserRepository
from app.keyboards.menus import main_menu_keyboard
from app.utils.i18n import t

router = Router()


@router.callback_query(F.data == "settings:open")
async def cb_settings(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="🇺🇿 O‘zbekcha", callback_data="lang:uz"),
            InlineKeyboardButton(text="🇷🇺 Русский", callback_data="lang:ru"),
            InlineKeyboardButton(text="🇬🇧 English", callback_data="lang:en"),
        ],
        [InlineKeyboardButton(text=t("btn_alerts", db_user.language), callback_data="alerts:open")],
        [InlineKeyboardButton(text=t("btn_back", db_user.language), callback_data="menu:home")],
    ])
    await call.message.edit_text("⚙️ <b>Sozlamalar</b>\n\nTilni tanlang:", reply_markup=kb)


@router.callback_query(F.data.startswith("lang:"))
async def cb_set_lang(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    new_lang = call.data.split(":")[1]
    await UserRepository(session).set_language(db_user.telegram_id, new_lang)
    await call.answer("✅")
    await call.message.edit_text("🌤️ <b>MeteoUZ</b>", reply_markup=main_menu_keyboard(new_lang))
