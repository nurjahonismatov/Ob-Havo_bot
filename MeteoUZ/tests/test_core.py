import json
from pathlib import Path
from app.services.geocoding import haversine_km
from app.utils.weather_codes import aqi_status, compass_dir, weather_meta


def test_uzbekistan_locations_dataset_complete():
    path = Path(__file__).resolve().parent.parent / "data" / "uzbekistan_locations.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    regions = data["regions"]
    assert len(regions) == 14
    total_districts = sum(len(r["districts"]) for r in regions)
    assert total_districts >= 180
    for r in regions:
        assert 37.0 <= r["latitude"] <= 46.0
        assert 55.0 <= r["longitude"] <= 74.0


def test_haversine_tashkent_to_samarkand():
    km = haversine_km(41.3111, 69.2797, 39.6542, 66.9597)
    assert 250 <= km <= 300


def test_weather_meta_and_aqi():
    emoji, label = weather_meta(0, "uz")
    assert emoji == "☀️"
    assert label == "Quyoshli"
    assert "Yaxshi" in aqi_status(25, "uz")
    assert compass_dir(0, "en") == "N"
    assert compass_dir(90, "en") == "E"
