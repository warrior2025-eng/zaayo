"""Zaayo Point: a Mystery Shop is never revealed to the customer, not even after booking.
Pickup happens at a neutral Zaayo Point (the shop drops a sealed bag there), delivery by a partner rider."""
import re

import pytest
from fastapi.testclient import TestClient

from app.main import app

CUST = {"Authorization": "Bearer demo-customer-9000000002"}


@pytest.fixture()
def client():
    with TestClient(app) as c:
        c.post("/demo/reset")
        yield c


def _order(client, **body):
    return client.post("/orders", json={"qty": 1, "customer_phone": "9000000002", **body}).json()


def _mystery_bag(client):
    return next(b for b in client.get("/bags/nearby").json()["bags"] if b["shop"]["anonymous"] and b["qty_left"] > 0)


def _login(client, role, phone):
    r = client.post("/auth/login", json={"phone": phone, "otp": "1234", "role": role})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def _point_phone(client, point_id):
    return next(p["phone"] for p in client.get("/demo/points").json()["points"] if p["id"] == point_id)


def test_bag_page_says_where_to_collect(client):
    bag = _mystery_bag(client)
    page = client.get(f"/bags/{bag['id']}").json()
    assert page["pickup_point"]["name"].startswith("Demo Zaayo Point")
    assert page["shop"]["name"] is None and re.fullmatch(r"Z-[A-Z2-9]{4}", page["shop"]["code"])
    public = next(b for b in client.get("/bags/nearby").json()["bags"] if not b["shop"]["anonymous"])
    assert client.get(f"/bags/{public['id']}").json()["pickup_point"] is None  # public shop: pickup at the shop


def test_public_shop_is_shown_and_collected_at_the_shop(client):
    bag = next(b for b in client.get("/bags/nearby").json()["bags"] if not b["shop"]["anonymous"])
    o = _order(client, bag_id=bag["id"])
    assert o["handover"] == "shop" and o["point"] is None and o["shop"]["name"].startswith("Demo ")


def test_full_point_flow_shop_drops_partner_hands_over(client):
    # Demo Gupta Sweets (Begum Bridge) is a Mystery Shop
    bag = next(b for b in client.get("/bags/nearby").json()["bags"]
               if b["shop"]["area_name"] == "Begum Bridge" and b["qty_left"] > 0)
    o = _order(client, bag_id=bag["id"])
    shop = _login(client, "shop", "9000000011")
    # the shop sees its own order with the point to drop at, but cannot hand it over at its counter
    mine = next(x for x in client.get("/shop/dashboard", headers=shop).json()["today_orders"] if x["id"] == o["id"])
    assert mine["shop"]["name"] == "Demo Gupta Sweets" and mine["point"]["id"] == o["point"]["id"]
    r = client.post("/shop/verify", json={"token": o["qr_token"]}, headers=shop)
    assert r.json()["detail"]["code"] == "qr_at_point"
    assert client.post(f"/shop/orders/{o['id']}/dropped", headers=shop).json()["dropped_at"]
    # customer sees "ready at the Zaayo Point", still no shop name
    mine = client.get(f"/orders/{o['id']}", headers=CUST).json()
    assert mine["dropped_at"] and mine["shop"]["name"] is None

    point = _login(client, "point", _point_phone(client, o["point"]["id"]))
    desk = client.get("/point/me", headers=point).json()
    row = next(x for x in desk["orders"] if x["id"] == o["id"])
    assert "qr_token" not in row and row["customer_phone"].startswith("******")
    assert row["shop"]["name"] is None  # the partner only sees the shop code
    done = client.post("/point/verify", json={"token": o["qr_token"]}, headers=point).json()
    assert done["order"]["status"] == "picked"
    again = client.post("/point/verify", json={"token": o["qr_token"]}, headers=point).json()
    assert again["detail"]["code"] == "qr_already_picked"


def test_other_point_cannot_hand_over(client):
    o = _order(client, bag_id=_mystery_bag(client)["id"])
    other = next(p for p in client.get("/demo/points").json()["points"] if p["id"] != o["point"]["id"])
    point = _login(client, "point", other["phone"])
    assert client.post("/point/verify", json={"token": o["qr_token"]}, headers=point).json()["detail"]["code"] == "qr_other_point"
    assert client.get(f"/orders/{o['id']}", headers=point).status_code == 404


def test_delivery_from_mystery_shop_keeps_it_hidden(client):
    client.post("/demo/delivery", json={"enabled": True})
    bag = next(b for b in client.get("/bags/nearby").json()["bags"] if b["shop"]["area_name"] == "Garh Road")
    assert bag["shop"]["anonymous"]
    o = _order(client, bag_id=bag["id"], fulfilment="delivery", address="Room 7, Demo Girls PG")
    assert o["handover"] == "delivery" and o["shop"]["name"] is None and o["rider"]


def test_slot_fallback_to_pickup_goes_to_the_point(client):
    state = client.post("/demo/delivery", json={"enabled": True}).json()
    slot = state["slots"][1]
    bag = next(b for b in client.get("/bags/nearby").json()["bags"] if b["shop"]["area_name"] == "Garh Road")
    o = _order(client, bag_id=bag["id"], fulfilment="delivery", slot_id=slot["id"], slot_fallback="pickup")
    client.post(f"/demo/slots/{slot['id']}/cutoff")
    p = client.get(f"/orders/{o['id']}", headers=CUST).json()
    assert p["fulfilment"] == "pickup" and p["handover"] == "point" and p["shop"]["name"] is None


def test_point_login_needs_a_point_phone(client):
    r = client.post("/auth/login", json={"phone": "9000000002", "otp": "1234", "role": "point"})
    assert r.json()["detail"]["code"] == "point_phone_unknown"
    assert client.get("/point/me", headers=CUST).json()["detail"]["code"] == "point_login_required"
