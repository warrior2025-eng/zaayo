"""Pickup/delivery money rules, batch slots, partner rider, Mystery Shop privacy and the safe migration."""
import json

import pytest
from fastapi.testclient import TestClient

from app import config
from app.delivery import commission_for, delivery_fee_for
from app.main import app

CUST = {"Authorization": "Bearer demo-customer-9000000002"}
OTHER = {"Authorization": "Bearer demo-customer-9000000009"}


@pytest.fixture()
def client():
    with TestClient(app) as c:
        c.post("/demo/reset")
        yield c


def _areas_bag(client, area_name):
    return next(b for b in client.get("/bags/nearby").json()["bags"] if b["shop"]["area_name"] == area_name)


def _order(client, **body):
    return client.post("/orders", json={"qty": 1, "customer_phone": "9000000002", **body})


# ---------- money ----------
def test_fee_formula_and_commission_rate():
    assert delivery_fee_for(0.3) == config.DELIVERY_BASE_FEE + config.DELIVERY_PER_KM  # min 1 km
    assert delivery_fee_for(2.2) == config.DELIVERY_BASE_FEE + 3 * config.DELIVERY_PER_KM  # rounded up
    assert 0.15 <= config.COMMISSION_RATE <= 0.20
    assert commission_for(200) == round(200 * config.COMMISSION_RATE)


def test_commission_same_for_pickup_and_delivery_and_fee_paid_by_customer(client):
    client.post("/demo/delivery", json={"enabled": True})
    bag = _areas_bag(client, "Garh Road")
    pickup = _order(client, bag_id=bag["id"]).json()
    delivery = _order(client, bag_id=bag["id"], fulfilment="delivery", address="Room 12, Demo Boys Hostel",
                      lat=28.968, lng=77.699).json()
    assert pickup["fulfilment"] == "pickup" and pickup["delivery_fee"] == 0
    assert delivery["fulfilment"] == "delivery" and delivery["delivery_fee"] > 0
    assert pickup["bag_amount"] == delivery["bag_amount"]
    assert pickup["commission"] == delivery["commission"] == commission_for(pickup["bag_amount"])  # same commission
    assert delivery["amount"] == delivery["bag_amount"] + delivery["delivery_fee"]  # fee fully on the customer
    assert pickup["amount"] == pickup["bag_amount"]
    assert delivery["rider"]["status"] == "assigned" and delivery["rider"]["provider"] == "demo-partner"


def test_delivery_off_by_default_means_pickup_only(client):
    bag = _areas_bag(client, "Garh Road")
    assert client.get(f"/bags/{bag['id']}/fulfilment").json() == {"delivery_available": False}
    r = _order(client, bag_id=bag["id"], fulfilment="delivery", address="Room 12, Demo Boys Hostel")
    assert r.status_code == 400 and r.json()["detail"]["code"] == "delivery_unavailable"


def test_rider_steps_and_shop_dashboard_show_delivery(client):
    client.post("/demo/delivery", json={"enabled": True})
    bag = _areas_bag(client, "Garh Road")
    o = _order(client, bag_id=bag["id"], fulfilment="delivery", address="Room 7, Demo Girls PG").json()
    step1 = client.post(f"/orders/{o['id']}/rider/next", headers=CUST).json()
    assert step1["rider"]["status"] == "picked_up" and step1["status"] == "picked"
    step2 = client.post(f"/orders/{o['id']}/rider/next", headers=CUST).json()
    assert step2["rider"]["status"] == "delivered"


# ---------- batch slots ----------
def test_slot_confirms_only_at_minimum(client):
    state = client.post("/demo/delivery", json={"enabled": True}).json()
    slot_a = state["slots"][0]
    assert slot_a["joined"] == 4 and slot_a["min_orders"] == config.SLOT_MIN_ORDERS == 5 and slot_a["status"] == "open"
    bag = _areas_bag(client, "Garh Road")
    quote = client.get(f"/bags/{bag['id']}/fulfilment").json()
    assert quote["delivery_available"] and any(s["id"] == slot_a["id"] and s["joined"] == 4 for s in quote["slots"])
    o = _order(client, bag_id=bag["id"], fulfilment="delivery", slot_id=slot_a["id"], address="Room 5",
               slot_fallback="pickup").json()
    assert o["slot"]["status"] == "confirmed" and o["slot"]["joined"] == 5
    assert o["rider"]["status"] == "assigned"  # riders booked once the slot confirmed
    slot_b = client.get("/demo/delivery").json()["slots"][1]
    assert slot_b["joined"] == 2 and slot_b["status"] == "open"  # still below the minimum


def test_slot_fallback_pickup_or_refund(client):
    state = client.post("/demo/delivery", json={"enabled": True}).json()
    slot_b = state["slots"][1]
    bag = _areas_bag(client, "Garh Road")
    left_before = client.get(f"/bags/{bag['id']}").json()["qty_left"]
    to_pickup = _order(client, bag_id=bag["id"], fulfilment="delivery", slot_id=slot_b["id"], slot_fallback="pickup").json()
    to_refund = _order(client, bag_id=bag["id"], fulfilment="delivery", slot_id=slot_b["id"], slot_fallback="refund").json()
    assert to_pickup["rider"] is None  # no rider while the slot is unconfirmed
    res = client.post(f"/demo/slots/{slot_b['id']}/cutoff").json()
    assert res["status"] == "failed" and res["joined"] < res["min_orders"]
    p = client.get(f"/orders/{to_pickup['id']}", headers=CUST).json()
    assert p["fulfilment"] == "pickup" and p["delivery_fee"] == 0 and p["amount"] == p["bag_amount"] and p["status"] == "paid"
    r = client.get(f"/orders/{to_refund['id']}", headers=CUST).json()
    assert r["status"] == "refunded"
    assert client.get(f"/bags/{bag['id']}").json()["qty_left"] == left_before  # -2 booked, +2 refunds back on sale (ours + seeded)
    closed = _order(client, bag_id=bag["id"], fulfilment="delivery", slot_id=slot_b["id"])
    assert closed.json()["detail"]["code"] == "slot_closed"


# ---------- Mystery Shop ----------
def test_api_hides_name_and_exact_location_of_mystery_shops(client):
    nearby = client.get("/bags/nearby").json()["bags"]
    mystery = [b for b in nearby if b["shop"]["anonymous"]]
    public = [b for b in nearby if not b["shop"]["anonymous"]]
    assert mystery and public  # seed has both
    for b in mystery:
        s = b["shop"]
        assert s["name"] is None and s["address"] is None and s["fssai_no"] is None and s["approx"]
        assert s["fssai_verified"] and s["area_name"]
        assert s["lat"] == round(s["lat"], 2) and s["lng"] == round(s["lng"], 2)
        assert (b["distance_km"] * 2) == int(b["distance_km"] * 2)  # rounded to 0.5 km
    assert all(b["shop"]["name"] for b in public)
    secret_names = {"Demo Gupta Sweets", "Demo College Canteen", "Demo Jain Sweets", "Demo Annapurna Caterers"}
    secret_addresses = {"Begum Bridge, Meerut", "Garh Road, Meerut", "Sadar Bazaar, Meerut", "Pallavpuram, Meerut"}
    for path in ["/bags/nearby", "/ticker", "/shops", f"/bags/{mystery[0]['id']}"]:
        text = json.dumps(client.get(path).json())
        assert not any(f'"{n}"' in text for n in secret_names), path
        assert not any(f"Demo address, {a}" in text for a in secret_addresses), path


def test_mystery_shop_stays_hidden_after_payment_and_order_is_private(client):
    bag = next(b for b in client.get("/bags/nearby").json()["bags"] if b["shop"]["anonymous"])
    o = _order(client, bag_id=bag["id"]).json()
    assert o["shop"]["name"] is None and o["shop"]["address"] is None and o["shop"]["lat"] is None  # never revealed
    assert o["handover"] == "point" and o["point"]["name"].startswith("Demo Zaayo Point")
    assert client.get(f"/orders/{o['id']}").status_code in (401, 404)  # no token
    assert client.get(f"/orders/{o['id']}", headers=OTHER).status_code == 404  # another customer
    mine = client.get(f"/orders/{o['id']}", headers=CUST).json()
    assert mine["shop"]["name"] is None and mine["shop"]["code"] == o["shop"]["code"]
    listed = next(x for x in client.get("/orders", headers=CUST).json()["orders"] if x["id"] == o["id"])
    assert listed["shop"]["name"] is None


def test_shop_can_turn_name_on(client):
    shop_hdr = {"Authorization": "Bearer demo-shop-9000000011"}  # Demo Gupta Sweets (mystery by default)
    assert client.get("/shop/me", headers=shop_hdr).json()["show_name"] is False
    client.post("/shop/settings", headers=shop_hdr, json={"show_name": True})
    names = {b["shop"]["name"] for b in client.get("/bags/nearby").json()["bags"]}
    assert "Demo Gupta Sweets" in names


# ---------- safe migration ----------
def test_migration_adds_columns_without_losing_rows(tmp_path, monkeypatch):
    from sqlalchemy import create_engine, inspect, text

    from app import db

    old = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with old.begin() as c:
        c.execute(text("CREATE TABLE shop (id INTEGER PRIMARY KEY, phone VARCHAR, name VARCHAR)"))
        c.execute(text("CREATE TABLE orders (id INTEGER PRIMARY KEY, amount INTEGER)"))
        c.execute(text("INSERT INTO shop (phone, name) VALUES ('9', 'Old shop')"))
        c.execute(text("INSERT INTO orders (amount) VALUES (120)"))
    monkeypatch.setattr(db, "engine", old)
    added = db.migrate()
    assert "shop.show_name" in added and "orders.fulfilment" in added and "orders.delivery_fee" in added
    cols = {c["name"] for c in inspect(old).get_columns("orders")}
    assert {"fulfilment", "bag_amount", "delivery_fee", "commission", "slot_id", "slot_fallback",
            "point_id", "dropped_at"} <= cols
    with old.begin() as c:
        assert c.execute(text("SELECT name, show_name FROM shop")).one() == ("Old shop", 0)
        assert c.execute(text("SELECT amount, fulfilment, delivery_fee FROM orders")).one() == (120, "pickup", 0)
    assert db.migrate() == []  # second run: nothing to do


def test_demo_reset_switches_delivery_on_for_the_hostel_area(monkeypatch):
    """Demo: customers can pick delivery right away in Garh Road; other areas stay pickup only."""
    monkeypatch.setattr(config, "DEMO_DELIVERY_ON", True)
    with TestClient(app) as c:
        c.post("/demo/reset")
        bags = c.get("/bags/nearby").json()["bags"]
        assert all(b["delivery"] == (b["shop"]["area_name"] == "Garh Road") for b in bags)
        garh = next(b for b in bags if b["shop"]["area_name"] == "Garh Road")
        quote = c.get(f"/bags/{garh['id']}/fulfilment").json()
        assert quote["delivery_available"] and any(s["joined"] == 4 for s in quote["slots"])
        monkeypatch.setattr(config, "DEMO_DELIVERY_ON", False)
        c.post("/demo/reset")  # leave the shared test DB pickup only
