from aiogram import F, Router
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import User
from app.utils.i18n import t

router = Router()


def _alerts_kb(user: User) -> InlineKeyboardMarkup:
    ns = user.notification_settings
    def mark(val: bool) -> str:
        return "✅" if val else "⚪"

    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=f"{mark(ns.morning_enabled)} 🌅 Ertalab ({ns.morning_time})", callback_data="alerts:toggle:morning_enabled")],
        [InlineKeyboardButton(text=f"{mark(ns.evening_enabled)} 🌙 Kechqurun ({ns.evening_time})", callback_data="alerts:toggle:evening_enabled")],
        [InlineKeyboardButton(text=f"{mark(ns.rain_alert)} 🌧️ Yomg‘ir", callback_data="alerts:toggle:rain_alert"),
         InlineKeyboardButton(text=f"{mark(ns.snow_alert)} ❄️ Qor", callback_data="alerts:toggle:snow_alert")],
        [InlineKeyboardButton(text=f"{mark(ns.wind_alert)} 💨 Kuchli shamol", callback_data="alerts:toggle:wind_alert"),
         InlineKeyboardButton(text=f"{mark(ns.temperature_alert)} 🌡️ Harorat", callback_data="alerts:toggle:temperature_alert")],
        [InlineKeyboardButton(text="⏸️ Vaqtincha to‘xtatish" if ns.mode != "paused" else "▶️ Qayta yoqish", callback_data="alerts:pause")],
        [InlineKeyboardButton(text=t("btn_back", user.language), callback_data="menu:home")],
    ])


@router.callback_query(F.data == "alerts:open")
async def cb_alerts_open(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    ns = db_user.notification_settings
    await call.message.edit_text(
        f"🔔 <b>Bildirishnomalar</b>\n\nRejim: <b>{ns.mode}</b>\nVaqt mintaqasi: <b>Asia/Tashkent</b>",
        reply_markup=_alerts_kb(db_user),
    )


@router.callback_query(F.data.startswith("alerts:toggle:"))
async def cb_alerts_toggle(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    field = call.data.split(":")[2]
    allowed = {"morning_enabled", "evening_enabled", "rain_alert", "snow_alert", "wind_alert", "temperature_alert"}
    if field in allowed:
        ns = db_user.notification_settings
        setattr(ns, field, not getattr(ns, field))
        await session.commit()
    await call.answer("✅ Saqlandi")
    await call.message.edit_reply_markup(reply_markup=_alerts_kb(db_user))


@router.callback_query(F.data == "alerts:pause")
async def cb_alerts_pause(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    ns = db_user.notification_settings
    ns.mode = "all" if ns.mode == "paused" else "paused"
    await session.commit()
    await call.answer("✅ Yangilandi")
    await call.message.edit_text(
        f"🔔 <b>Bildirishnomalar</b>\n\nRejim: <b>{ns.mode}</b>\nVaqt mintaqasi: <b>Asia/Tashkent</b>",
        reply_markup=_alerts_kb(db_user),
    )
