import json
from pathlib import Path

LOCALES_DIR = Path(__file__).resolve().parent.parent / "locales"
_CACHE: dict[str, dict[str, str]] = {}


def _load(lang: str) -> dict[str, str]:
    if lang not in {"uz", "ru", "en"}:
        lang = "uz"
    if lang not in _CACHE:
        path = LOCALES_DIR / f"{lang}.json"
        _CACHE[lang] = json.loads(path.read_text(encoding="utf-8"))
    return _CACHE[lang]


def t(key: str, lang: str = "uz", **kwargs) -> str:
    table = _load(lang)
    template = table.get(key) or _load("uz").get(key, key)
    return template.format(**kwargs) if kwargs else template


def localize_place(obj, lang: str = "uz") -> str:
    if obj is None:
        return "Toshkent"
    if lang == "ru":
        return obj.name_ru
    if lang == "en":
        return obj.name_en
    return obj.name_uz
