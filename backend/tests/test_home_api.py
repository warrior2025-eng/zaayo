"""Home page data: nearest bag outside the radius, impact totals, shops list (temp SQLite, see conftest.py)."""
import pytest
from fastapi.testclient import TestClient

from app.main import app

DELHI = {"lat": 28.6139, "lng": 77.2090}  # ~70 km from Meerut


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        c.post("/demo/reset")
        yield c


def test_far_away_returns_nearest_outside(client):
    d = client.get("/bags/nearby", params=DELHI).json()
    assert d["count"] == 0 and d["radius_km"] == 25
    n = d["nearest_outside"]
    assert n and 50 < n["distance_km"] < 100 and n["area_name"] and n["shop_type"]
    assert n["shop_name"] is None or n["shop_name"].startswith("Demo ")  # mystery shops: no name
    near = client.get("/bags/nearby").json()
    assert near["count"] > 0 and near["nearest_outside"] is None
    wide = client.get("/bags/nearby", params={**DELHI, "radius_km": 100}).json()
    assert wide["count"] > 0  # bigger radius finds the Meerut bags


def test_impact_totals_are_real_numbers(client):
    before = client.get("/stats/impact").json()
    assert before["meals_saved"] == before["bags_sold"] + before["bags_donated"] > 0
    assert before["co2_kg"] == round(before["food_kg"] * 2.5, 1)
    assert before["shops"] >= 6 and before["live_bags"] >= 5
    bag = client.get("/bags/nearby").json()["bags"][0]
    client.post("/orders", json={"bag_id": bag["id"], "qty": 1, "customer_phone": "9000000002"})
    after = client.get("/stats/impact").json()
    assert after["bags_sold"] == before["bags_sold"] + 1
    assert after["customer_saved"] == before["customer_saved"] + (bag["original_value"] - bag["current_price"])


def test_shops_list(client):
    d = client.get("/shops").json()
    assert d["count"] >= 6
    first = d["shops"][0]
    assert first["live_bags"] >= 1 and first["from_price"] > 0 and first["distance_km"] >= 0
    assert all(s["distance_km"] <= 25 for s in d["shops"])
    assert client.get("/shops", params=DELHI).json()["count"] == 0
