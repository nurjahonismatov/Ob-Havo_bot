from aiogram import F, Router
from aiogram.filters import CommandStart
from aiogram.types import CallbackQuery, Message

from app.database.models import User
from app.keyboards.menus import main_menu_keyboard, welcome_keyboard
from app.utils.i18n import t

router = Router()


@router.message(CommandStart())
async def cmd_start(message: Message, db_user: User) -> None:
    await message.answer(
        t("welcome", db_user.language),
        reply_markup=welcome_keyboard(db_user.language),
    )


@router.callback_query(F.data == "menu:home")
async def cb_home(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    await call.message.edit_text(
        f"🌤️ <b>MeteoUZ</b>",
        reply_markup=main_menu_keyboard(db_user.language),
    )


@router.callback_query(F.data == "menu:about")
async def cb_about(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    await call.message.edit_text(
        t("about_text", db_user.language),
        reply_markup=main_menu_keyboard(db_user.language),
    )
