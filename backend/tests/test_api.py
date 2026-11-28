"""API tests against a temporary SQLite DB (see conftest.py)."""
import pytest
from fastapi.testclient import TestClient

from app.main import MEERUT, app

SHOP = {"Authorization": "Bearer demo-shop-9000000001"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        c.post("/demo/reset")
        yield c


def test_distances_are_real_not_zero(client):
    d = client.get("/bags/nearby").json()
    assert d["center"] == {"lat": MEERUT[0], "lng": MEERUT[1]}
    assert d["count"] >= 8
    assert all(b["distance_km"] > 0.1 for b in d["bags"])  # koi shop default centre pe nahi
    far = client.get("/bags/nearby", params={"lat": 28.6139, "lng": 77.2090}).json()  # Delhi
    assert far["count"] == 0  # 25 km se bahar


def test_error_has_code_and_params(client):
    r = client.post("/auth/login", json={"phone": "9000000001", "otp": "0000", "role": "shop"})
    assert r.status_code == 400 and r.json()["detail"]["code"] == "otp_wrong"
    bag = client.get("/bags/nearby").json()["bags"][0]
    r = client.post("/orders", json={"bag_id": bag["id"], "qty": 10, "customer_phone": "9000000002"})
    assert r.json()["detail"] == {"code": "qty_exceeds", "message": f"Only {bag['qty_left']} bags left",
                                  "params": {"left": bag["qty_left"]}}


def test_zaayo_sense_and_csv_error_codes(client):
    r = client.post("/zaayo-sense/predict", json={"use_sample": True, "festival": True}, headers=SHOP).json()
    assert r["total_monthly_saving"] > 0 and 0 <= r["weekday_index"] <= 6
    r = client.post("/zaayo-sense/predict", json={"use_sample": False, "csv_text": "a,b\n1,2\n"})
    assert r.status_code == 400 and r.json()["detail"]["code"] == "csv_missing_columns"


def test_stale_bag_goes_to_animal_feed(client):
    client.post("/donations/run-closing", headers=SHOP)
    dons = client.get("/shop/donations", headers=SHOP).json()["donations"]
    stale = [d for d in dons if d["bag_title"] == "Demo Day-old Bread Bag"]
    assert stale and stale[0]["route"] == "animal_feed"
