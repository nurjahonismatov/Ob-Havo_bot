import asyncio
from aiogram import Bot, F, Router
from aiogram.exceptions import TelegramForbiddenError
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from app.database.repositories import LogRepository, UserRepository
from app.services.weather_api import weather_api
from app.utils.i18n import t

router = Router()


class BroadcastState(StatesGroup):
    waiting_text = State()


def _is_admin(user_id: int) -> bool:
    return user_id in settings.admin_id_list


def _admin_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="📊 Statistika", callback_data="adm:stats"),
            InlineKeyboardButton(text="👥 Foydalanuvchilar", callback_data="adm:users"),
        ],
        [
            InlineKeyboardButton(text="🩺 API holati", callback_data="adm:health"),
            InlineKeyboardButton(text="📋 Xatolar logi", callback_data="adm:errors"),
        ],
        [InlineKeyboardButton(text="📣 Ommaviy xabar", callback_data="adm:broadcast")],
    ])


@router.message(Command("admin"))
async def cmd_admin(message: Message) -> None:
    if not _is_admin(message.from_user.id):
        await message.answer(t("access_denied", "uz"))
        return
    await message.answer("🛡️ <b>MeteoUZ Admin Panel</b>", reply_markup=_admin_kb())


@router.callback_query(F.data == "adm:stats")
async def cb_admin_stats(call: CallbackQuery, session: AsyncSession) -> None:
    if not _is_admin(call.from_user.id):
        await call.answer("⛔", show_alert=True)
        return
    await call.answer()
    stats = await UserRepository(session).get_admin_stats()
    regions_txt = "\n".join(f"• {name}: <b>{cnt}</b>" for name, cnt in stats["regions"]) or "—"
    text = (
        f"📊 <b>Bot statistikasi</b>\n\n"
        f"👥 Jami: <b>{stats['total']}</b>\n"
        f"🆕 Bugun: <b>{stats['today']}</b>\n"
        f"⚡ Faol (24s): <b>{stats['active_24h']}</b>\n"
        f"🔔 Bildirishnoma yoqilgan: <b>{stats['notifications_enabled']}</b>\n"
        f"🚫 Bloklaganlar: <b>{stats['blocked']}</b>\n"
        f"⚠️ Xatolar: <b>{stats['errors_count']}</b>\n\n"
        f"<b>Hududlar bo‘yicha:</b>\n{regions_txt}"
    )
    await call.message.edit_text(text, reply_markup=_admin_kb())


@router.callback_query(F.data == "adm:users")
async def cb_admin_users(call: CallbackQuery, session: AsyncSession) -> None:
    if not _is_admin(call.from_user.id):
        await call.answer("⛔", show_alert=True)
        return
    await call.answer()
    users = await UserRepository(session).get_recent_users(limit=25)
    lines = []
    for u in users:
        uname = f"@{u.username}" if u.username else f"id:{u.telegram_id}"
        loc = u.district.name_uz if u.district else "—"
        lines.append(f"• <b>{u.full_name}</b> ({uname}) — {loc} [{u.language}]")
    await call.message.edit_text(
        "👥 <b>So‘nggi foydalanuvchilar</b>\n\n" + ("\n".join(lines) or "Bo‘sh"),
        reply_markup=_admin_kb(),
    )


@router.callback_query(F.data == "adm:health")
async def cb_admin_health(call: CallbackQuery) -> None:
    if not _is_admin(call.from_user.id):
        await call.answer("⛔", show_alert=True)
        return
    await call.answer()
    res = await weather_api.check_health()
    await call.message.edit_text(
        f"🩺 <b>API holati</b>\n\n"
        f"Open-Meteo Forecast: {'🟢 OK' if res['open_meteo_forecast'] else '🔴 ERROR'}\n"
        f"Open-Meteo Air Quality: {'🟢 OK' if res['open_meteo_air_quality'] else '🔴 ERROR'}",
        reply_markup=_admin_kb(),
    )


@router.callback_query(F.data == "adm:errors")
async def cb_admin_errors(call: CallbackQuery, session: AsyncSession) -> None:
    if not _is_admin(call.from_user.id):
        await call.answer("⛔", show_alert=True)
        return
    await call.answer()
    errs = await LogRepository(session).recent_errors(10)
    txt = "\n".join(f"• [{e.scope}] {e.message[:100]}" for e in errs) or "Xatoliklar yo‘q."
    await call.message.edit_text(f"📋 <b>So‘nggi xatolar</b>\n\n{txt}", reply_markup=_admin_kb())


@router.callback_query(F.data == "adm:broadcast")
async def cb_admin_broadcast(call: CallbackQuery, state: FSMContext) -> None:
    if not _is_admin(call.from_user.id):
        await call.answer("⛔", show_alert=True)
        return
    await call.answer()
    await state.set_state(BroadcastState.waiting_text)
    await call.message.answer("📣 Barcha faol foydalanuvchilarga yuboriladigan xabar matnini kiriting:")


@router.message(BroadcastState.waiting_text, F.text)
async def msg_admin_broadcast(message: Message, state: FSMContext, bot: Bot, session: AsyncSession) -> None:
    if not _is_admin(message.from_user.id):
        return
    await state.clear()
    users = await UserRepository(session).list_all_active()
    sent, failed, blocked = 0, 0, 0
    for u in users:
        try:
            await bot.send_message(u.telegram_id, message.text)
            sent += 1
        except TelegramForbiddenError:
            blocked += 1
            await UserRepository(session).mark_blocked(u.telegram_id, True)
        except Exception:
            failed += 1
        await asyncio.sleep(0.05)

    await message.answer(
        f"✅ Ommaviy xabar yakunlandi:\nYuborildi: <b>{sent}</b>\nBloklangan: <b>{blocked}</b>\nXato: <b>{failed}</b>"
    )
