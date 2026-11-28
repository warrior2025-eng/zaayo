"""Tests for shop sign-up, demo-only reset, customer cancel and sales logging (temp SQLite, see conftest.py)."""
from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import app

SHOP = {"Authorization": "Bearer demo-shop-9000000001"}
NEW = {"Authorization": "Bearer demo-shop-9123456789"}
NEW_SHOP = {"phone": "9123456789", "otp": "1234", "name": "Test Bakery", "type": "bakery", "address": "Test road, Meerut",
            "lat": 28.98, "lng": 77.70, "fssai_no": "12345678901234", "food_type": "veg", "donate_route": "ngo"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        c.post("/demo/reset")
        if c.get("/shop/me", headers=NEW).status_code != 200:
            assert c.post("/auth/register-shop", json=NEW_SHOP).status_code == 200
        yield c


def test_register_shop_rules(client):
    dup = client.post("/auth/register-shop", json=NEW_SHOP)
    assert dup.status_code == 409 and dup.json()["detail"]["code"] == "phone_taken"
    bad = client.post("/auth/register-shop", json={**NEW_SHOP, "phone": "9123456700", "otp": "0000"})
    assert bad.json()["detail"]["code"] == "otp_wrong"
    login = client.post("/auth/login", json={"phone": "9123456789", "otp": "1234", "role": "shop"}).json()
    assert login["token"] == "demo-shop-9123456789" and login["name"] == "Test Bakery"


def test_registered_shop_survives_demo_reset(client):
    bag = client.post("/shop/bags", headers=NEW, json={
        "title": "Test bag", "food_type": "veg", "original_value": 100, "min_price": 40, "qty_total": 2,
        "pickup_start": "2099-01-01T19:00:00+05:30", "pickup_end": "2099-01-01T22:00:00+05:30",
        "packed_at": datetime.now().astimezone().isoformat()})
    assert bag.status_code == 200, bag.text
    client.post("/demo/reset")
    assert client.get("/shop/me", headers=NEW).json()["name"] == "Test Bakery"  # registered shop kept
    assert client.get(f"/bags/{bag.json()['id']}").status_code == 200  # and its bag
    assert client.get("/shop/me", headers=SHOP).json()["name"] == "Demo Sharma Bakery"  # demo re-seeded
    names = {d["ngo_name"] for d in client.get("/shop/donations", headers=SHOP).json()["donations"]}
    assert names and all(n.startswith("Demo ") for n in names)
    assert not any(w in n for n in names for w in ("Roti", "Gaushala", "Kamdhenu", "Seva"))


def test_old_id_token_still_works(client):
    shop_id = client.get("/shop/me", headers=SHOP).json()["id"]
    assert client.get("/shop/me", headers={"Authorization": f"Bearer demo-shop-{shop_id}"}).status_code == 200


def test_customer_cancel_restocks(client):
    bag = client.get("/bags/nearby").json()["bags"][0]
    o = client.post("/orders", json={"bag_id": bag["id"], "qty": 1, "customer_phone": "9000000002"}).json()
    assert client.get(f"/bags/{bag['id']}").json()["qty_left"] == bag["qty_left"] - 1
    r = client.post(f"/orders/{o['id']}/cancel", json={"customer_phone": "9000000002"})
    assert r.status_code == 200 and r.json()["status"] == "refunded"
    assert client.get(f"/bags/{bag['id']}").json()["qty_left"] == bag["qty_left"]
    again = client.post(f"/orders/{o['id']}/cancel", json={"customer_phone": "9000000002"})
    assert again.json()["detail"]["code"] == "order_not_cancellable"
    other = client.post(f"/orders/{o['id']}/cancel", json={"customer_phone": "9999999999"})
    assert other.json()["detail"]["code"] == "order_not_found"


def test_sales_log_feeds_zaayo_sense(client):
    today = date.today()
    rows = [{"date": (today - timedelta(days=d)).isoformat(), "item": "Samosa", "made_qty": 60, "sold_qty": 40,
             "unit_price": 15} for d in range(1, 15)]
    r = client.post("/shop/sales", headers=NEW, json={"rows": rows}).json()
    assert r["days"] == 14 and r["enough"] and r["items"] == ["samosa"]
    client.post("/shop/sales", headers=NEW, json={"rows": rows[:1]})  # same day again -> replaced, not duplicated
    assert client.get("/shop/sales/summary", headers=NEW).json()["days"] == 14
    sense = client.post("/zaayo-sense/predict", headers=NEW, json={"use_sample": True}).json()
    assert sense["source"] == "history" and sense["items"][0]["item"] == "samosa"
    assert sense["items"][0]["recommend"] == 42  # ceil(40 * 1.05)
    future = client.post("/shop/sales", headers=NEW, json={"rows": [{**rows[0], "date": "2099-01-01"}]})
    assert future.json()["detail"]["code"] == "sales_future_date"


def test_csv_upload_can_be_saved_to_history(client):
    csv = "date,item,made_qty,sold_qty,unit_price\n" + "".join(
        f"{(date.today() - timedelta(days=d)).isoformat()},pastry,20,,50\n" for d in range(1, 4))  # blank sold -> 0
    r = client.post("/zaayo-sense/predict", headers=NEW, json={"use_sample": False, "csv_text": csv, "save_csv": True}).json()
    assert r["source"] == "csv" and r["saved_rows"] == 3
    assert "pastry" in client.get("/shop/sales/summary", headers=NEW).json()["items"]


def test_demo_shop_sense_is_labelled_sample(client):
    assert client.post("/zaayo-sense/predict", headers=SHOP, json={"use_sample": True}).json()["source"] == "sample"
