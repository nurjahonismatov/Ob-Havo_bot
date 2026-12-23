from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import User
from app.database.repositories import LocationRepository, UserRepository
from app.keyboards.menus import districts_keyboard, gps_request_keyboard, main_menu_keyboard, regions_keyboard
from app.services.geocoding import find_nearest_district
from app.utils.i18n import localize_place, t

router = Router()


class SearchLocationState(StatesGroup):
    waiting_query = State()


@router.callback_query(F.data == "loc:regions")
async def cb_regions(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    await call.answer()
    regions = await LocationRepository(session).list_regions()
    await call.message.edit_text(
        t("choose_region", db_user.language),
        reply_markup=regions_keyboard(regions, db_user.language),
    )


@router.callback_query(F.data.startswith("loc:r:"))
async def cb_region_districts(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    await call.answer()
    region_id = int(call.data.split(":")[2])
    districts = await LocationRepository(session).list_districts(region_id)
    await call.message.edit_text(
        t("choose_district", db_user.language),
        reply_markup=districts_keyboard(districts, db_user.language),
    )


@router.callback_query(F.data.startswith("loc:d:"))
async def cb_select_district(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    await call.answer()
    district_id = int(call.data.split(":")[2])
    dist = await LocationRepository(session).get_district(district_id)
    if not dist:
        return
    await UserRepository(session).set_location(
        db_user.telegram_id, dist.region_id, dist.id, dist.latitude, dist.longitude
    )
    place = localize_place(dist, db_user.language)
    await call.message.edit_text(
        t("location_saved", db_user.language, place=place),
        reply_markup=main_menu_keyboard(db_user.language),
    )


@router.callback_query(F.data == "loc:search")
async def cb_search_prompt(call: CallbackQuery, db_user: User, state: FSMContext) -> None:
    await call.answer()
    await state.set_state(SearchLocationState.waiting_query)
    await call.message.answer(t("search_prompt", db_user.language))


@router.message(SearchLocationState.waiting_query, F.text)
async def msg_search_location(message: Message, db_user: User, session: AsyncSession, state: FSMContext) -> None:
    await state.clear()
    matches = await LocationRepository(session).search_districts(message.text)
    if not matches:
        await message.answer("Hech narsa topilmadi.", reply_markup=main_menu_keyboard(db_user.language))
        return
    await message.answer(
        t("choose_district", db_user.language),
        reply_markup=districts_keyboard(matches, db_user.language),
    )


@router.callback_query(F.data == "loc:gps")
async def cb_gps_prompt(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    await call.message.answer(
        t("gps_prompt", db_user.language),
        reply_markup=gps_request_keyboard(db_user.language),
    )


@router.message(F.location)
async def msg_gps_location(message: Message, db_user: User, session: AsyncSession) -> None:
    districts = await LocationRepository(session).all_districts()
    nearest, dist_km = find_nearest_district(message.location.latitude, message.location.longitude, districts)
    place = localize_place(nearest, db_user.language)
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("btn_confirm", db_user.language), callback_data=f"loc:d:{nearest.id}")],
        [InlineKeyboardButton(text=t("btn_select_region", db_user.language), callback_data="loc:regions")],
    ])
    await message.answer(
        t("gps_confirm", db_user.language, place=place, distance=dist_km),
        reply_markup=kb,
    )


@router.callback_query(F.data == "fav:list")
async def cb_favorites(call: CallbackQuery, db_user: User) -> None:
    await call.answer()
    rows = [
        [
            InlineKeyboardButton(text=f"⭐ {fav.name}", callback_data=f"fav:use:{fav.id}"),
            InlineKeyboardButton(text="🗑", callback_data=f"fav:del:{fav.id}"),
        ]
        for fav in db_user.favorites
    ]
    rows.append([InlineKeyboardButton(text="➕ Joriy hududni saqlash", callback_data="fav:add_current")])
    rows.append([InlineKeyboardButton(text=t("btn_back", db_user.language), callback_data="menu:home")])
    await call.message.edit_text("⭐ <b>Sevimli hududlar</b>", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


@router.callback_query(F.data == "fav:add_current")
async def cb_fav_add_current(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    place = localize_place(db_user.district, db_user.language)
    await UserRepository(session).add_favorite(db_user.id, place, db_user.latitude or 41.3111, db_user.longitude or 69.2797)
    await call.answer("⭐ Saqlandi!")
    await cb_favorites(call, db_user)


@router.callback_query(F.data.startswith("fav:del:"))
async def cb_fav_del(call: CallbackQuery, db_user: User, session: AsyncSession) -> None:
    fav_id = int(call.data.split(":")[2])
    await UserRepository(session).remove_favorite(db_user.id, fav_id)
    await call.answer("🗑 O‘chirildi")
    await cb_favorites(call, db_user)
