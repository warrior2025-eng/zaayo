from datetime import datetime, timedelta

from app.donate import choose_route, haversine_km, nearest_ngo
from app.models import NGO

NOW = datetime(2026, 11, 28, 16, 0)


def test_fresh_food_goes_to_ngo():
    assert choose_route(NOW - timedelta(hours=3), "ngo", NOW) == "ngo"


def test_older_than_12h_forced_to_animal_feed():
    assert choose_route(NOW - timedelta(hours=12, minutes=1), "ngo", NOW) == "animal_feed"


def test_exactly_12h_still_ngo():
    assert choose_route(NOW - timedelta(hours=12), "ngo", NOW) == "ngo"


def test_shop_preference_animal_feed_respected():
    assert choose_route(NOW - timedelta(hours=1), "animal_feed", NOW) == "animal_feed"


def test_nearest_ngo_by_haversine():
    ngos = [NGO(name="Far", lat=29.10, lng=77.80, type="ngo"), NGO(name="Near", lat=28.985, lng=77.707, type="ngo"),
            NGO(name="Gaushala", lat=28.9846, lng=77.7065, type="animal_feed")]
    assert nearest_ngo(ngos, 28.9845, 77.7064, "ngo").name == "Near"
    assert nearest_ngo(ngos, 28.9845, 77.7064, "animal_feed").name == "Gaushala"
    assert 0 < haversine_km(28.9845, 77.7064, 28.9930, 77.7020) < 2
