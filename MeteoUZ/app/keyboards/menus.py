from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, KeyboardButton, ReplyKeyboardMarkup
from app.database.models import District, Region
from app.utils.i18n import localize_place, t


def welcome_keyboard(lang: str = "uz") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("btn_select_region", lang), callback_data="loc:regions")],
        [InlineKeyboardButton(text=t("btn_gps", lang), callback_data="loc:gps")],
        [
            InlineKeyboardButton(text=t("btn_settings", lang), callback_data="settings:open"),
            InlineKeyboardButton(text=t("btn_about", lang), callback_data="menu:about"),
        ],
    ])


def main_menu_keyboard(lang: str = "uz") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("btn_current", lang), callback_data="wx:current")],
        [
            InlineKeyboardButton(text=t("btn_hourly", lang), callback_data="wx:hourly"),
            InlineKeyboardButton(text=t("btn_daily", lang), callback_data="wx:daily"),
        ],
        [
            InlineKeyboardButton(text=t("btn_monthly", lang), callback_data="wx:monthly"),
            InlineKeyboardButton(text=t("btn_precip", lang), callback_data="wx:precip"),
        ],
        [
            InlineKeyboardButton(text=t("btn_wind", lang), callback_data="wx:wind"),
            InlineKeyboardButton(text=t("btn_sun", lang), callback_data="wx:sun"),
        ],
        [
            InlineKeyboardButton(text=t("btn_aqi", lang), callback_data="wx:aqi"),
            InlineKeyboardButton(text=t("btn_favorites", lang), callback_data="fav:list"),
        ],
        [
            InlineKeyboardButton(text=t("btn_change_loc", lang), callback_data="loc:regions"),
            InlineKeyboardButton(text=t("btn_alerts", lang), callback_data="alerts:open"),
        ],
        [InlineKeyboardButton(text=t("btn_settings", lang), callback_data="settings:open")],
    ])


def back_to_menu_keyboard(lang: str = "uz") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("btn_back", lang), callback_data="menu:home")],
    ])


def regions_keyboard(regions: list[Region], lang: str = "uz") -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    for i in range(0, len(regions), 2):
        rows.append([
            InlineKeyboardButton(text=localize_place(r, lang), callback_data=f"loc:r:{r.id}")
            for r in regions[i : i + 2]
        ])
    rows.append([
        InlineKeyboardButton(text=t("btn_search", lang), callback_data="loc:search"),
        InlineKeyboardButton(text=t("btn_gps", lang), callback_data="loc:gps"),
    ])
    rows.append([InlineKeyboardButton(text=t("btn_back", lang), callback_data="menu:home")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def districts_keyboard(districts: list[District], lang: str = "uz") -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    for i in range(0, len(districts), 2):
        rows.append([
            InlineKeyboardButton(text=localize_place(d, lang), callback_data=f"loc:d:{d.id}")
            for d in districts[i : i + 2]
        ])
    rows.append([InlineKeyboardButton(text=t("btn_back", lang), callback_data="loc:regions")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def gps_request_keyboard(lang: str = "uz") -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t("btn_gps", lang), request_location=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )
