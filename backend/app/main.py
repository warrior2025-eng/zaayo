"""Zaayo backend — FastAPI. "Kuch bhi zaaya nahi."

DEMO app: login = demo phone + OTP 1234, payment = mock UPI (no real money).
Errors carry a stable `code` (see errors.py) so the web app can translate them.
Run:  uvicorn app.main:app --reload --port 8000
"""
import asyncio
import io
import math
import os
import threading
import time
from contextlib import asynccontextmanager
from datetime import date as date_type, datetime, timedelta

import pandas as pd
import qrcode
import qrcode.image.svg
from fastapi import Depends, FastAPI, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from . import zaayo_sense
from .zaayo_sense import SenseError
from .db import IS_SQLITE, ON_VERCEL, create_db, engine, get_session
from .donate import haversine_km, run_auto_donate
from .errors import ApiError, fail
from .gemini import gemini_enabled
from . import config
from .delivery import (advance_job, area_for_shop, delivery_fee_for, ensure_job, maybe_confirm_slot, money_breakdown,
                       nearest_area, process_slots, slot_dict)
from .models import Area, Bag, DeliveryJob, DeliverySlot, Donation, Order, SalesHistory, Shop, ZaayoPoint
from .points import assign_point, ensure_points, point_dict, point_for_shop, shop_code, uses_point
from .pricing import price_info
from .seed import SAMPLE_CSV, demo_has_live_bags, demo_shop, new_token, reset_demo, seed_if_empty
from .timeutil import ist_today, iso, parse_client_time, to_ist, utcnow
from .trust import refresh_trust, trust_map
from .voice import parse_voice

DEMO_OTP = "1234"
MEERUT = (28.9845, 77.7064)


# ---------------- Background auto-donate loop ----------------
def _auto_donate_job() -> int:
    with Session(engine) as s:
        process_slots(s)  # batch slots past their cut-off: confirm or fall back
        n = len(run_auto_donate(s, utcnow()))
        empty = not demo_has_live_bags(s)
    if empty:  # every demo bag is over: refill, so the demo never shows an empty city
        reset_demo()
        print("[demo] no live demo bags left -> fresh demo data")
    return n


async def donate_loop():
    """Har 60 second: jin bags ka pickup khatam ho gaya, unhe donate karo."""
    while True:
        try:
            n = await asyncio.to_thread(_auto_donate_job)
            if n:
                print(f"[auto-donate] {n} bag(s) donate hue")
        except Exception as e:  # loop kabhi band na ho
            print(f"[auto-donate] error: {e}")
        await asyncio.sleep(60)


# ---------------- Startup: tables + demo seed ----------------
# Vercel serverless pe startup event bharose ka nahi hai, isliye pehli request pe bhi ye chalta hai.
_ready = False
_ready_lock = threading.Lock()
_last_donate = 0.0


def ensure_ready() -> None:
    global _ready
    if _ready:
        return
    with _ready_lock:
        if not _ready:
            create_db()
            seed_if_empty()
            with Session(engine) as s:
                ensure_points(s)  # stable partner points (also on databases seeded before they existed)
            _ready = True


def maybe_auto_donate() -> None:
    """Serverless pe background loop nahi chalta: request aane pe max 60 sec me ek baar check."""
    global _last_donate
    if time.time() - _last_donate < 60:
        return
    _last_donate = time.time()
    try:
        _auto_donate_job()
    except Exception as e:
        print(f"[auto-donate] error: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = None
    if not ON_VERCEL:  # local / normal server: startup pe seed + 60 sec loop
        await asyncio.to_thread(ensure_ready)
        task = asyncio.create_task(donate_loop())
    yield
    if task:
        task.cancel()


app = FastAPI(title="Zaayo API (Demo)", lifespan=lifespan)


@app.middleware("http")
async def ready_middleware(request, call_next):
    if not _ready:
        await asyncio.to_thread(ensure_ready)
    if ON_VERCEL and request.method != "OPTIONS":
        await asyncio.to_thread(maybe_auto_donate)
    try:
        return await call_next(request)
    except Exception as e:  # unexpected error: JSON 500 *inside* CORS, so the browser shows a real error, not ERR_FAILED
        print(f"[error] {request.method} {request.url.path}: {type(e).__name__}: {e}")
        return JSONResponse(status_code=500, content={"detail": {"code": "server_error", "message": "Something went wrong", "params": {}}})


# CORS sabse bahar wala middleware hai (baad me add hua), taaki error responses pe bhi headers lagein
# Zaayo ke apne domains hamesha allowed hain; ALLOWED_ORIGINS env se aur origins jud sakte hain.
DEFAULT_ORIGINS = [
    "https://www.zaayo.food",
    "https://zaayo.food",
    "https://zaayo-web.vercel.app",  # old Vercel URL, still works
    "http://localhost:3000",
]
origins = list(dict.fromkeys(
    DEFAULT_ORIGINS + [o.strip().rstrip("/") for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
))
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------- Helpers ----------------
def _areas(session: Session) -> dict[int, Area]:
    return {a.id: a for a in session.exec(select(Area)).all()}


def is_public(shop: Shop) -> bool:
    return bool(shop.show_name)


def shop_dict(shop: Shop, trust: dict | None = None, reveal: bool = True, area: Area | None = None) -> dict:
    """reveal=False is used on every public endpoint. Mystery shops (show_name off) then lose name, address,
    FSSAI number and exact coordinates; only an approximate point (rounded to ~1 km) is sent."""
    t = trust or {"score": shop.trust_score, "is_new": False, "ratings": 0}
    public = reveal or is_public(shop)
    d = {"id": shop.id, "type": shop.type, "food_type": shop.food_type, "trust_score": t["score"],
         "trust_new": t["is_new"], "ratings_count": t["ratings"], "area_name": area.name if area else None,
         "fssai_verified": bool(shop.fssai_no) and shop.fssai_no != "Pending", "anonymous": not public,
         "show_name": bool(shop.show_name), "code": shop_code(shop)}
    if public:
        d.update(name=shop.name, address=shop.address, lat=shop.lat, lng=shop.lng, fssai_no=shop.fssai_no,
                 donate_route=shop.donate_route, approx=False)
    else:
        d.update(name=None, address=None, lat=round(shop.lat, 2), lng=round(shop.lng, 2), fssai_no=None, approx=True)
    return d


def public_distance(km: float, shop: Shop, reveal: bool) -> float:
    """Mystery shops: distance rounded up to 0.5 km so it cannot pin down the exact spot."""
    return round(km, 2) if (reveal or is_public(shop)) else max(0.5, math.ceil(km * 2) / 2)


def bag_dict(bag: Bag, shop: Shop, now: datetime, trust: dict | None = None, origin=None, reveal: bool = True,
             area: Area | None = None, point: ZaayoPoint | None = None) -> dict:
    p = price_info(bag.original_value, bag.min_price, bag.pickup_start, bag.pickup_end, now)
    d = {
        "id": bag.id, "title": bag.title, "food_type": bag.food_type, "original_value": bag.original_value,
        "min_price": bag.min_price, "qty_total": bag.qty_total, "qty_left": bag.qty_left, "status": bag.status,
        "pickup_start": iso(bag.pickup_start), "pickup_end": iso(bag.pickup_end), "packed_at": iso(bag.packed_at),
        "current_price": p["current_price"], "discount_pct": p["discount_pct"], "effective_off": p["effective_off"],
        "window": p["window"], "at_min_price": p["at_min_price"], "next_drop_at": iso(p["next_drop_at"]),
        "next_price": p["next_price"], "started": now >= bag.pickup_start,
        "shop": shop_dict(shop, trust, reveal=reveal, area=area),
        "pickup_point": point_dict(point, area) if point else None,  # mystery shop: collect here, not at the shop
        "delivery": bool(area and area.delivery_enabled),  # this area has partner delivery switched on
    }
    if origin:
        d["distance_km"] = public_distance(haversine_km(origin[0], origin[1], shop.lat, shop.lng), shop, reveal)
    return d


STATUS_LABELS = {"paid": "Paid (demo)", "picked": "Picked up", "refunded": "Refund initiated (demo)"}


def order_dict(o: Order, bag: Bag | None = None, shop: Shop | None = None, session: Session | None = None,
               viewer: str = "customer") -> dict:
    """viewer = customer | shop | point. A Mystery Shop is never revealed to the customer (or the point):
    pickup is at a Zaayo Point, delivery by a partner rider. Only a public shop, or a mystery shop with no
    Zaayo Point near (pickup at its counter), is shown to the customer."""
    bag_amount = o.bag_amount if o.bag_amount is not None else o.amount - (o.delivery_fee or 0)
    d = {"id": o.id, "bag_id": o.bag_id, "customer_phone": o.customer_phone, "qty": o.qty, "amount": o.amount,
         "status": o.status, "status_label": STATUS_LABELS.get(o.status, o.status),
         "qr_token": o.qr_token, "rating": o.rating, "on_time": o.on_time,
         "created_at": iso(o.created_at), "picked_at": iso(o.picked_at),
         "fulfilment": o.fulfilment or "pickup", "bag_amount": bag_amount, "delivery_fee": o.delivery_fee or 0,
         "commission": o.commission if o.commission is not None else money_breakdown(bag_amount, 0)["commission"],
         "delivery_address": o.delivery_address, "slot_fallback": o.slot_fallback, "slot": None, "rider": None,
         "point": None, "dropped_at": iso(o.dropped_at),
         "handover": "delivery" if o.fulfilment == "delivery" else ("point" if o.point_id else "shop")}
    if viewer == "point":
        d.pop("qr_token")  # the partner scans the customer's QR; it never gets the codes
        d["customer_phone"] = "******" + o.customer_phone[-4:]
    if session is not None:
        if o.point_id:
            pt = session.get(ZaayoPoint, o.point_id)
            d["point"] = point_dict(pt, session.get(Area, pt.area_id)) if pt else None
        if o.slot_id:
            slot = session.get(DeliverySlot, o.slot_id)
            d["slot"] = slot_dict(session, slot) if slot else None
        job = session.exec(select(DeliveryJob).where(DeliveryJob.order_id == o.id)).first()
        if job:
            d["rider"] = {"provider": job.provider, "ref": job.external_ref, "name": job.rider_name,
                          "phone": job.rider_phone, "status": job.status, "updated_at": iso(job.updated_at)}
    if bag:
        d["bag"] = {"id": bag.id, "title": bag.title, "food_type": bag.food_type,
                    "pickup_start": iso(bag.pickup_start), "pickup_end": iso(bag.pickup_end),
                    "packed_at": iso(bag.packed_at), "status": bag.status}
    if shop:
        reveal = viewer == "shop" or not uses_point(shop) or (o.fulfilment == "pickup" and not o.point_id)
        area = session.get(Area, shop.area_id) if (session is not None and shop.area_id) else None
        base = {"type": shop.type, "code": shop_code(shop), "area_name": area.name if area else None,
                "trust_score": shop.trust_score, "anonymous": not reveal,
                "fssai_verified": bool(shop.fssai_no) and shop.fssai_no != "Pending"}
        if reveal:
            base.update(id=shop.id, name=shop.name, address=shop.address, fssai_no=shop.fssai_no,
                        lat=shop.lat, lng=shop.lng)
        else:
            base.update(id=None, name=None, address=None, fssai_no=None, lat=None, lng=None)
        d["shop"] = base
    return d


def shop_token(shop: Shop) -> str:
    """DEMO token. Phone-based, so it keeps working after a demo reset (shop ids change)."""
    return f"demo-shop-{shop.phone}"


def _shop_from_token(authorization: str, session: Session) -> Shop:
    token = authorization.replace("Bearer", "").strip()
    if not token.startswith("demo-shop-"):
        fail(401, "shop_login_required", "Shop login required (demo: 9000000001 / OTP 1234)")
    key = token.removeprefix("demo-shop-")
    shop = None
    if len(key) == 10 and key.isdigit():  # phone (new tokens)
        shop = session.exec(select(Shop).where(Shop.phone == key)).first()
    elif key.isdigit():  # old id-based tokens
        shop = session.get(Shop, int(key))
    if not shop:
        fail(401, "shop_not_found", "Shop not found, please log in again")
    return shop


def customer_phone_from(authorization: str) -> str:
    """DEMO customer token = 'demo-customer-<phone>'. Real app: JWT after SMS OTP."""
    token = authorization.replace("Bearer", "").strip()
    phone = token.removeprefix("demo-customer-")
    if not token.startswith("demo-customer-") or len(phone) != 10 or not phone.isdigit():
        fail(401, "customer_login_required", "Please log in as a customer")
    return phone


def _order_for_viewer(order_id: int, authorization: str, session: Session) -> tuple[Order, str]:
    """The customer who paid, the shop that owns the bag, or the Zaayo Point it is collected at. Nobody else."""
    o = session.get(Order, order_id)
    if not o:
        fail(404, "order_not_found", "Order not found")
    token = authorization.replace("Bearer", "").strip()
    if token.startswith("demo-shop-"):
        shop = _shop_from_token(authorization, session)
        if session.get(Bag, o.bag_id).shop_id == shop.id:
            return o, "shop"
    elif token.startswith("demo-point-"):
        if o.point_id and _point_from_token(authorization, session).id == o.point_id:
            return o, "point"
    elif token.startswith("demo-customer-") and customer_phone_from(authorization) == o.customer_phone:
        return o, "customer"
    fail(404, "order_not_found", "Order not found")


def point_token(point: ZaayoPoint) -> str:
    """DEMO token for a Zaayo Point partner (phone-based, survives a demo reset)."""
    return f"demo-point-{point.phone}"


def _point_from_token(authorization: str, session: Session) -> ZaayoPoint:
    token = authorization.replace("Bearer", "").strip()
    if not token.startswith("demo-point-"):
        fail(401, "point_login_required", "Zaayo Point login required")
    pt = session.exec(select(ZaayoPoint).where(ZaayoPoint.phone == token.removeprefix("demo-point-"))).first()
    if not pt:
        fail(401, "point_not_found", "Zaayo Point not found, please log in again")
    return pt


def current_shop(authorization: str = Header(default=""), session: Session = Depends(get_session)) -> Shop:
    """DEMO auth: token = 'demo-shop-<id>'. Asli app me JWT + SMS OTP hoga."""
    return _shop_from_token(authorization, session)


# ---------------- Basic ----------------
@app.get("/health")
def health():
    return {"ok": True, "db": "sqlite" if IS_SQLITE else "postgres", "gemini": gemini_enabled(), "time": iso(utcnow()),
            "cors_origins": origins}  # public URLs hi hain, secret nahi


@app.get("/")
def root():
    return {"app": "Zaayo API (Demo)", "tagline": "Kuch bhi zaaya nahi.", "docs": "/docs"}


def _live_rows(session: Session, now: datetime):
    return session.exec(select(Bag, Shop).where(Bag.shop_id == Shop.id).where(Bag.status == "live")
                        .where(Bag.qty_left > 0).where(Bag.pickup_end > now)).all()


# ---------------- Customer: bags ----------------
@app.get("/bags/nearby")
def bags_nearby(lat: float = MEERUT[0], lng: float = MEERUT[1], food_type: str = "all",
                radius_km: float = 25, session: Session = Depends(get_session)):
    now = utcnow()
    trust = trust_map(session)
    areas = _areas(session)
    ft = food_type.lower()
    out = []
    nearest = None
    for bag, shop in _live_rows(session, now):
        # "Veg" filter me Jain bhi aata hai (Jain khana bhi shakahari hai)
        if ft == "veg" and bag.food_type not in ("veg", "jain"):
            continue
        if ft in ("jain", "egg", "nonveg") and bag.food_type != ft:
            continue
        d = bag_dict(bag, shop, now, trust.get(shop.id), origin=(lat, lng), reveal=False, area=areas.get(shop.area_id))
        if d["distance_km"] <= radius_km:
            out.append(d)
        elif nearest is None or d["distance_km"] < nearest["distance_km"]:
            s_pub = d["shop"]
            nearest = {"distance_km": d["distance_km"], "shop_name": s_pub["name"], "shop_type": shop.type,
                       "area_name": s_pub["area_name"], "lat": s_pub["lat"], "lng": s_pub["lng"], "bag_id": bag.id}
    out.sort(key=lambda d: d["distance_km"])
    # Kuch na mile to sabse paas wala live bag batao (radius ke bahar), taaki user wahan ja sake
    return {"center": {"lat": lat, "lng": lng}, "radius_km": radius_km, "count": len(out), "bags": out,
            "nearest_outside": None if out else nearest, "server_time": iso(now)}


@app.get("/stats/impact")
def impact_stats(session: Session = Depends(get_session)):
    """Totals across all shops, straight from the database (demo data included, so the UI labels it)."""
    now = utcnow()
    rows = session.exec(select(Order, Bag).where(Order.bag_id == Bag.id).where(Order.status.in_(("paid", "picked")))).all()
    bags_sold = sum(o.qty for o, _ in rows)
    customer_saved = sum(max(b.original_value * o.qty - (o.bag_amount if o.bag_amount is not None else o.amount), 0)
                         for o, b in rows)
    dons = session.exec(select(Donation)).all()
    bags_donated = sum(d.qty for d in dons)
    meals = bags_sold + bags_donated
    food_kg = round(meals * 0.4, 1)
    return {
        "meals_saved": meals,
        "food_kg": food_kg,
        "co2_kg": round(food_kg * 2.5, 1),
        "customer_saved": customer_saved,
        "bags_sold": bags_sold,
        "bags_donated": bags_donated,
        "donated_value": sum(d.value for d in dons),
        "shops": len(session.exec(select(Shop)).all()),
        "live_bags": len(_live_rows(session, now)),
    }


@app.get("/shops")
def list_shops(lat: float = MEERUT[0], lng: float = MEERUT[1], radius_km: float = 25,
               session: Session = Depends(get_session)):
    """Shops near a point with trust score, live bag count and cheapest live price."""
    now = utcnow()
    trust = trust_map(session)
    areas = _areas(session)
    live: dict[int, list] = {}
    for bag, shop in _live_rows(session, now):
        p = price_info(bag.original_value, bag.min_price, bag.pickup_start, bag.pickup_end, now)
        live.setdefault(shop.id, []).append((p["current_price"], bag.id))
    out = []
    for shop in session.exec(select(Shop)).all():
        real = haversine_km(lat, lng, shop.lat, shop.lng)
        if real > radius_km:
            continue
        dist = public_distance(real, shop, reveal=False)
        prices = sorted(live.get(shop.id, []))  # (price, bag_id), cheapest first
        out.append({**shop_dict(shop, trust.get(shop.id), reveal=False, area=areas.get(shop.area_id)),
                    "distance_km": dist, "live_bags": len(prices),
                    "from_price": prices[0][0] if prices else None, "cheapest_bag_id": prices[0][1] if prices else None})
    out.sort(key=lambda x: (-x["live_bags"], x["distance_km"]))
    return {"count": len(out), "shops": out}


@app.get("/ticker")
def ticker(session: Session = Depends(get_session)):
    """Samosa Sensex: har live bag ka current % off aur trend."""
    now = utcnow()
    areas = _areas(session)
    items = []
    for bag, shop in _live_rows(session, now):
        p = price_info(bag.original_value, bag.min_price, bag.pickup_start, bag.pickup_end, now)
        area = areas.get(shop.area_id)
        items.append({"bag_id": bag.id, "item": bag.title.replace("Demo ", ""),
                      "shop": shop.name.replace("Demo ", "") if is_public(shop) else None,  # mystery: no name
                      "shop_type": shop.type, "area_name": area.name if area else None,
                      "off": p["effective_off"], "price": p["current_price"], "original": bag.original_value,
                      # up = pichhli window se discount badha (price gira)
                      "trend": "up" if p["window"] > 0 and now >= bag.pickup_start else "flat",
                      "next_drop_at": iso(p["next_drop_at"])})
    items.sort(key=lambda x: -x["off"])
    return {"items": items, "server_time": iso(now)}


@app.get("/bags/{bag_id}")
def get_bag(bag_id: int, session: Session = Depends(get_session)):
    bag = session.get(Bag, bag_id)
    if not bag:
        fail(404, "bag_not_found", "Bag not found")
    shop = session.get(Shop, bag.shop_id)
    point = point_for_shop(session, shop) if uses_point(shop) else None
    return bag_dict(bag, shop, utcnow(), trust_map(session).get(shop.id), reveal=False, area=area_for_shop(session, shop),
                    point=point)


@app.get("/bags/{bag_id}/fulfilment")
def bag_fulfilment(bag_id: int, lat: float | None = None, lng: float | None = None, session: Session = Depends(get_session)):
    """Pickup is always offered. Delivery only if the shop's area has delivery switched on."""
    bag = session.get(Bag, bag_id)
    if not bag:
        fail(404, "bag_not_found", "Bag not found")
    process_slots(session)
    shop = session.get(Shop, bag.shop_id)
    area = area_for_shop(session, shop)
    if not area or not area.delivery_enabled:
        return {"delivery_available": False}
    if lat is not None and lng is not None:
        dist = haversine_km(shop.lat, shop.lng, lat, lng)
    else:  # no customer location yet: quote to the area centre
        dist = haversine_km(shop.lat, shop.lng, area.lat, area.lng)
    now = utcnow()
    slots = session.exec(select(DeliverySlot).where(DeliverySlot.area_id == area.id)
                         .where(DeliverySlot.status.in_(("open", "confirmed"))).where(DeliverySlot.cutoff_at > now)
                         .order_by(DeliverySlot.slot_at)).all()
    return {"delivery_available": True, "area_name": area.name, "distance_km": round(dist, 1),
            "max_km": config.DELIVERY_MAX_KM, "in_range": dist <= config.DELIVERY_MAX_KM,
            "fee": delivery_fee_for(dist), "base_fee": config.DELIVERY_BASE_FEE, "per_km": config.DELIVERY_PER_KM,
            "slots": [slot_dict(session, s, shop) for s in slots]}


# ---------------- Login (DEMO) ----------------
class LoginIn(BaseModel):
    phone: str
    otp: str
    role: str = "customer"  # customer | shop | point


@app.post("/auth/login")
def login(body: LoginIn, session: Session = Depends(get_session)):
    phone = "".join(ch for ch in body.phone if ch.isdigit())[-10:]
    if len(phone) != 10:
        fail(400, "phone_invalid", "Enter a 10-digit phone number")
    if body.otp.strip() != DEMO_OTP:
        fail(400, "otp_wrong", "Wrong OTP (demo OTP: 1234)")
    if body.role == "shop":
        shop = session.exec(select(Shop).where(Shop.phone == phone)).first()
        if not shop:
            fail(404, "shop_phone_unknown", "This number does not belong to a demo shop (try 9000000001)")
        return {"role": "shop", "phone": phone, "token": shop_token(shop), "shop_id": shop.id, "name": shop.name}
    if body.role == "point":
        pt = session.exec(select(ZaayoPoint).where(ZaayoPoint.phone == phone)).first()
        if not pt:
            fail(404, "point_phone_unknown", "This number does not belong to a Zaayo Point (try 9100000002)")
        return {"role": "point", "phone": phone, "token": point_token(pt), "point_id": pt.id, "name": pt.name}
    return {"role": "customer", "phone": phone, "token": f"demo-customer-{phone}", "name": "Demo Customer"}


class RegisterShopIn(BaseModel):
    phone: str
    otp: str
    name: str = Field(min_length=2, max_length=80)
    type: str = "bakery"  # bakery | mithai | cafe | canteen | caterer
    address: str = Field(min_length=3, max_length=160)
    lat: float = Field(ge=6, le=37)  # roughly India
    lng: float = Field(ge=68, le=98)
    fssai_no: str = Field(default="", max_length=20)
    food_type: str = "veg"
    donate_route: str = "ngo"
    show_name: bool = False  # Mystery Shop by default


@app.post("/auth/register-shop")
def register_shop(body: RegisterShopIn, session: Session = Depends(get_session)):
    """New shop sign-up (demo OTP 1234). Registered shops are kept when demo data is reset."""
    phone = "".join(ch for ch in body.phone if ch.isdigit())[-10:]
    if len(phone) != 10:
        fail(400, "phone_invalid", "Enter a 10-digit phone number")
    if body.otp.strip() != DEMO_OTP:
        fail(400, "otp_wrong", "Wrong OTP (demo OTP: 1234)")
    if session.exec(select(Shop).where(Shop.phone == phone)).first():
        fail(409, "phone_taken", "A shop with this phone number already exists. Please log in.")
    if body.type not in ("bakery", "mithai", "cafe", "canteen", "caterer"):
        fail(400, "shop_type_invalid", "Invalid shop type")
    if body.food_type not in ("veg", "jain", "egg", "nonveg"):
        fail(400, "food_type_invalid", "Invalid food type")
    shop = Shop(phone=phone, name=body.name.strip(), type=body.type, address=body.address.strip(), lat=body.lat,
                lng=body.lng, fssai_no=body.fssai_no.strip() or "Pending", food_type=body.food_type,
                donate_route=body.donate_route if body.donate_route in ("ngo", "animal_feed") else "ngo",
                show_name=body.show_name)
    area = nearest_area(session, body.lat, body.lng)
    shop.area_id = area.id if area else None
    session.add(shop)
    session.commit()
    session.refresh(shop)
    return {"role": "shop", "phone": phone, "token": shop_token(shop), "shop_id": shop.id, "name": shop.name}


# ---------------- Booking + mock UPI ----------------
class OrderIn(BaseModel):
    bag_id: int
    qty: int = Field(ge=1, le=10)
    customer_phone: str
    fulfilment: str = "pickup"  # pickup (default, free) | delivery
    address: str | None = None  # delivery address (or room / name for a hostel slot)
    lat: float | None = None
    lng: float | None = None
    slot_id: int | None = None  # hostel / PG batch slot
    slot_fallback: str = "pickup"  # if the slot does not fill: pickup | refund


@app.post("/orders")
def create_order(body: OrderIn, session: Session = Depends(get_session)):
    """Mock UPI 'success' ke baad frontend isko call karta hai. Koi asli payment nahi."""
    now = utcnow()
    bag = session.get(Bag, body.bag_id)
    if not bag or bag.status != "live" or bag.pickup_end <= now:
        fail(400, "bag_unavailable", "This bag is no longer available")
    if body.qty > bag.qty_left:
        fail(400, "qty_exceeds", f"Only {bag.qty_left} bags left", left=bag.qty_left)
    price = price_info(bag.original_value, bag.min_price, bag.pickup_start, bag.pickup_end, now)["current_price"]
    shop = session.get(Shop, bag.shop_id)
    bag_amount = price * body.qty
    fee, slot, address, drop = 0, None, None, None
    if body.fulfilment == "delivery":
        area = area_for_shop(session, shop)
        if not area or not area.delivery_enabled:
            fail(400, "delivery_unavailable", "Delivery is not available for this shop's area")
        if body.slot_id:
            process_slots(session, now)
            slot = session.get(DeliverySlot, body.slot_id)
            if not slot or slot.area_id != area.id or slot.status == "failed" or slot.cutoff_at <= now:
                fail(400, "slot_closed", "This delivery slot is closed")
            if body.slot_fallback not in ("pickup", "refund"):
                fail(400, "slot_fallback_invalid", "Choose pickup or refund if the slot does not fill")
            dist = haversine_km(shop.lat, shop.lng, slot.lat, slot.lng)
            address = f"{slot.name}{', ' + body.address.strip()[:80] if body.address and body.address.strip() else ''}"
            drop = (slot.lat, slot.lng)
        else:
            if not body.address or len(body.address.strip()) < 5:
                fail(400, "address_required", "Enter a delivery address")
            dlat, dlng = (body.lat, body.lng) if body.lat is not None and body.lng is not None else (area.lat, area.lng)
            dist = haversine_km(shop.lat, shop.lng, dlat, dlng)
            if dist > config.DELIVERY_MAX_KM:
                fail(400, "delivery_too_far", f"Delivery is up to {config.DELIVERY_MAX_KM:g} km", km=config.DELIVERY_MAX_KM)
            address, drop = body.address.strip()[:200], (dlat, dlng)
        fee = delivery_fee_for(dist)  # paid fully by the customer
    elif body.fulfilment != "pickup":
        fail(400, "fulfilment_invalid", "Choose pickup or delivery")
    money = money_breakdown(bag_amount, fee)  # commission is on the bag price only
    order = Order(bag_id=bag.id, customer_phone=body.customer_phone, qty=body.qty, amount=money["total"],
                  bag_amount=bag_amount, delivery_fee=fee, commission=money["commission"], fulfilment=body.fulfilment,
                  delivery_address=address, slot_id=slot.id if slot else None,
                  slot_fallback=body.slot_fallback if slot else None, status="paid", qr_token=new_token(), created_at=now)
    assign_point(session, order, shop)  # mystery shop pickup: at a Zaayo Point, the shop stays private
    bag.qty_left -= body.qty
    if bag.qty_left == 0:
        bag.status = "sold_out"
    session.add(order)
    session.add(bag)
    session.commit()
    session.refresh(order)
    if body.fulfilment == "delivery":
        if slot:
            maybe_confirm_slot(session, slot)  # 5th order confirms the slot and books riders for all
            if slot.status == "confirmed":
                ensure_job(session, order, shop, drop)
        else:
            ensure_job(session, order, shop, drop)  # partner rider assigned right away
        session.commit()
    session.refresh(bag)
    return order_dict(order, bag, shop, session)


@app.get("/orders")
def list_orders(authorization: str = Header(default=""), session: Session = Depends(get_session)):
    """The logged-in customer's orders (shop revealed: they paid)."""
    phone = customer_phone_from(authorization)
    process_slots(session)
    rows = session.exec(select(Order, Bag, Shop).where(Order.bag_id == Bag.id).where(Bag.shop_id == Shop.id)
                        .where(Order.customer_phone == phone).order_by(Order.created_at.desc())).all()
    return {"orders": [order_dict(o, b, s, session) for o, b, s in rows]}


@app.get("/orders/{order_id}")
def get_order(order_id: int, authorization: str = Header(default=""), session: Session = Depends(get_session)):
    process_slots(session)
    o, viewer = _order_for_viewer(order_id, authorization, session)
    bag = session.get(Bag, o.bag_id)
    return order_dict(o, bag, session.get(Shop, bag.shop_id), session, viewer=viewer)


@app.post("/orders/{order_id}/rider/next")
def rider_next(order_id: int, authorization: str = Header(default=""), session: Session = Depends(get_session)):
    """DEMO: move the simulated partner rider one step (Assigned -> Picked up -> Delivered)."""
    o, viewer = _order_for_viewer(order_id, authorization, session)
    job = session.exec(select(DeliveryJob).where(DeliveryJob.order_id == o.id)).first()
    if not job:
        fail(400, "no_rider", "No rider is assigned to this order yet")
    advance_job(session, job)
    if job.status in ("picked_up", "delivered") and o.status == "paid":
        o.status, o.picked_at = "picked", utcnow()
        session.add(o)
    session.commit()
    bag = session.get(Bag, o.bag_id)
    return order_dict(o, bag, session.get(Shop, bag.shop_id), session, viewer=viewer)


@app.get("/orders/{order_id}/qr.svg")
def order_qr(order_id: int, session: Session = Depends(get_session)):
    """Python 'qrcode' library se QR (SVG, isliye Pillow ki zaroorat nahi)."""
    o = session.get(Order, order_id)
    if not o:
        fail(404, "order_not_found", "Order not found")
    img = qrcode.make(o.qr_token, image_factory=qrcode.image.svg.SvgPathImage, box_size=12)
    buf = io.BytesIO()
    img.save(buf)
    return Response(buf.getvalue(), media_type="image/svg+xml")


class CancelOrderIn(BaseModel):
    customer_phone: str


@app.post("/orders/{order_id}/cancel")
def cancel_order(order_id: int, body: CancelOrderIn, session: Session = Depends(get_session)):
    """Customer cancels before pickup: demo refund + the bags go back on sale."""
    o = session.get(Order, order_id)
    if not o or o.customer_phone != body.customer_phone:
        fail(404, "order_not_found", "Order not found")
    bag = session.get(Bag, o.bag_id)
    if o.status != "paid" or bag.pickup_end <= utcnow():
        fail(400, "order_not_cancellable", "This order can no longer be cancelled")
    o.status = "refunded"  # demo: no real refund, only the status
    if bag.status in ("live", "sold_out"):
        bag.qty_left += o.qty
        bag.status = "live"
    session.add(o)
    session.add(bag)
    session.commit()
    session.refresh(o)
    return order_dict(o, bag, session.get(Shop, bag.shop_id), session)


class RateIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    on_time: bool = True
    customer_phone: str


@app.post("/orders/{order_id}/rate")
def rate_order(order_id: int, body: RateIn, session: Session = Depends(get_session)):
    o = session.get(Order, order_id)
    if not o or o.customer_phone != body.customer_phone:
        fail(404, "order_not_found", "Order not found")
    if o.status != "picked":
        fail(400, "rate_after_pickup", "You can rate only after pickup")
    o.rating, o.on_time = body.rating, body.on_time
    session.add(o)
    session.commit()
    try:
        refresh_trust(session)  # Trust Score turant update (rating is already saved even if this fails)
    except Exception as e:
        session.rollback()
        print(f"[trust] refresh skipped: {e}")
    bag = session.get(Bag, o.bag_id)  # may be gone if a demo reset ran meanwhile
    return {"ok": True, "trust": trust_map(session).get(bag.shop_id) if bag else None}


# ---------------- Shop ----------------
@app.get("/shop/me")
def shop_me(shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    return shop_dict(shop, trust_map(session).get(shop.id), area=area_for_shop(session, shop))


class ShopSettingsIn(BaseModel):
    show_name: bool


@app.post("/shop/settings")
def shop_settings(body: ShopSettingsIn, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    """'Show my shop name publicly' (off = Mystery Shop: name never shown; pickups go via a Zaayo Point)."""
    shop.show_name = body.show_name
    session.add(shop)
    session.commit()
    return shop_dict(shop, trust_map(session).get(shop.id), area=area_for_shop(session, shop))


@app.get("/shop/dashboard")
def shop_dashboard(shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    """Barbadi ka Hisaab (pichhle 30 din)."""
    now = utcnow()
    since = now - timedelta(days=30)

    hist = session.exec(select(SalesHistory).where(SalesHistory.shop_id == shop.id)
                        .where(SalesHistory.date >= since.date())).all()
    wasted_before = sum(max(h.made_qty - h.sold_qty, 0) * h.unit_price for h in hist)

    order_rows = session.exec(select(Order, Bag).where(Order.bag_id == Bag.id).where(Bag.shop_id == shop.id)
                              .order_by(Order.created_at.desc())).all()
    good = [(o, b) for o, b in order_rows if o.created_at >= since and o.status in ("paid", "picked")]
    recovered = sum((o.bag_amount if o.bag_amount is not None else o.amount) for o, _ in good)  # no delivery fees
    bags_sold = sum(o.qty for o, _ in good)

    dons = session.exec(select(Donation).where(Donation.shop_id == shop.id).where(Donation.created_at >= since)).all()
    donated_value = sum(d.value for d in dons)
    donated_qty = sum(d.qty for d in dons)

    bags_saved = bags_sold + donated_qty  # 1 bag ≈ 1 meal (estimate)
    food_kg = bags_saved * 0.4  # 0.4 kg per bag (estimate)
    co2 = round(food_kg * 2.5, 1)  # 2.5 kg CO2e per kg food (estimate)

    today = ist_today(now)
    bags = session.exec(select(Bag).where(Bag.shop_id == shop.id).order_by(Bag.pickup_start.desc())).all()
    today_bags = [bag_dict(b, shop, now) for b in bags
                  if b.status == "live" or to_ist(b.pickup_start).date() == today]
    today_orders = [order_dict(o, b, shop, session, viewer="shop") for o, b in order_rows
                    if to_ist(o.created_at).date() == today or (o.slot_id and o.status == "paid")]

    return {
        "shop": shop_dict(shop, trust_map(session).get(shop.id), area=area_for_shop(session, shop)),
        "period_days": 30,
        "hisaab": {
            "wasted_before": wasted_before,
            "recovered": recovered,
            "donated_value": donated_value,
            "meals_saved": bags_saved,
            "food_kg": round(food_kg, 1),
            "co2_kg": co2,
            "bags_sold": bags_sold,
            "bags_donated": donated_qty,
        },
        "today_bags": today_bags,
        "today_orders": today_orders,
    }


class BagIn(BaseModel):
    title: str
    food_type: str = "veg"
    original_value: int = Field(ge=1)
    min_price: int = Field(ge=1)
    qty_total: int = Field(ge=1, le=100)
    pickup_start: str
    pickup_end: str
    packed_at: str  # food safety: zaroori


@app.post("/shop/bags")
def create_bag(body: BagIn, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    now = utcnow()
    try:
        start, end, packed = (parse_client_time(body.pickup_start), parse_client_time(body.pickup_end),
                              parse_client_time(body.packed_at))
    except ValueError:
        fail(400, "time_invalid", "Invalid time format")
    if body.food_type not in ("veg", "jain", "egg", "nonveg"):
        fail(400, "food_type_invalid", "Invalid food type")
    if end <= start or end <= now:
        fail(400, "end_time_invalid", "Pickup end must be after the start and in the future")
    if body.min_price > body.original_value:
        fail(400, "min_gt_original", "Minimum price cannot be more than the bag value")
    if packed > now + timedelta(minutes=5):
        fail(400, "packed_future", "Packed time cannot be in the future")
    if now - packed > timedelta(hours=12):
        fail(400, "packed_stale", "Food packed more than 12 hours ago cannot be listed; it goes to animal feed only")
    bag = Bag(shop_id=shop.id, title=body.title.strip()[:80] or "Surprise Zaayo Bag", food_type=body.food_type,
              original_value=body.original_value, min_price=body.min_price, qty_total=body.qty_total,
              qty_left=body.qty_total, pickup_start=start, pickup_end=end, packed_at=packed, created_at=now)
    session.add(bag)
    session.commit()
    session.refresh(bag)
    return bag_dict(bag, shop, now)


@app.post("/shop/bags/{bag_id}/cancel")
def cancel_bag(bag_id: int, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    bag = session.get(Bag, bag_id)
    if not bag or bag.shop_id != shop.id:
        fail(404, "bag_not_found", "Bag not found")
    if bag.status in ("donated", "cancelled"):
        fail(400, "bag_closed", "This bag is already closed")
    bag.status, bag.qty_left = "cancelled", 0
    refunded = 0
    for o in session.exec(select(Order).where(Order.bag_id == bag.id).where(Order.status == "paid")).all():
        o.status = "refunded"  # demo: asli refund nahi, sirf status
        session.add(o)
        refunded += 1
    session.add(bag)
    session.commit()
    return {"ok": True, "refunded_orders": refunded,
            "message": f"Bag cancelled. {refunded} order(s): refund initiated (demo)"}


class VerifyIn(BaseModel):
    token: str


@app.post("/shop/verify")
def verify_qr(body: VerifyIn, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    token = body.token.strip().upper().replace(" ", "")
    if token and not token.startswith("ZY-"):
        token = "ZY-" + token
    o = session.exec(select(Order).where(Order.qr_token == token)).first()
    if not o:
        fail(404, "qr_not_found", "QR code not found")
    bag = session.get(Bag, o.bag_id)
    if bag.shop_id != shop.id:
        fail(403, "qr_other_shop", "This order belongs to another shop")
    if o.status == "picked":
        fail(400, "qr_already_picked", "This order was already picked up")
    if o.status == "refunded":
        fail(400, "qr_refunded", "This order was refunded")
    if o.point_id:
        fail(400, "qr_at_point", "This order is collected at the Zaayo Point. Drop the sealed bag there.")
    o.status, o.picked_at = "picked", utcnow()
    session.add(o)
    job = session.exec(select(DeliveryJob).where(DeliveryJob.order_id == o.id)).first()
    if job and job.status == "assigned":  # delivery: the partner rider collected it at the counter
        advance_job(session, job)
    session.commit()
    session.refresh(o)
    return {"ok": True, "message": f"Order #{o.id} picked up", "order": order_dict(o, bag, shop, session, viewer="shop")}


@app.post("/shop/orders/{order_id}/dropped")
def shop_dropped(order_id: int, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    """The shop handed the sealed bag to its Zaayo Point."""
    o = session.get(Order, order_id)
    if not o or session.get(Bag, o.bag_id).shop_id != shop.id:
        fail(404, "order_not_found", "Order not found")
    if not o.point_id or o.status != "paid":
        fail(400, "not_point_order", "This order is not waiting for a Zaayo Point drop")
    o.dropped_at = o.dropped_at or utcnow()
    session.add(o)
    session.commit()
    return order_dict(o, session.get(Bag, o.bag_id), shop, session, viewer="shop")


# ---------------- Zaayo Point (partner handover desk, DEMO) ----------------
def current_point(authorization: str = Header(default=""), session: Session = Depends(get_session)) -> ZaayoPoint:
    return _point_from_token(authorization, session)


def _point_orders(session: Session, pt: ZaayoPoint) -> list[dict]:
    today = ist_today(utcnow())
    rows = session.exec(select(Order, Bag, Shop).where(Order.bag_id == Bag.id).where(Bag.shop_id == Shop.id)
                        .where(Order.point_id == pt.id).order_by(Order.created_at.desc())).all()
    keep = [(o, b, s) for o, b, s in rows
            if o.status == "paid" or (o.picked_at and to_ist(o.picked_at).date() == today)]
    return [order_dict(o, b, s, session, viewer="point") for o, b, s in keep]


@app.get("/point/me")
def point_me(pt: ZaayoPoint = Depends(current_point), session: Session = Depends(get_session)):
    return {"point": point_dict(pt, session.get(Area, pt.area_id)), "orders": _point_orders(session, pt)}


@app.post("/point/orders/{order_id}/received")
def point_received(order_id: int, pt: ZaayoPoint = Depends(current_point), session: Session = Depends(get_session)):
    """The partner got the sealed bag from the shop."""
    o = session.get(Order, order_id)
    if not o or o.point_id != pt.id:
        fail(404, "order_not_found", "Order not found")
    if o.status != "paid":
        fail(400, "not_point_order", "This order is not waiting at this Zaayo Point")
    o.dropped_at = o.dropped_at or utcnow()
    session.add(o)
    session.commit()
    return {"ok": True}


@app.post("/point/verify")
def point_verify(body: VerifyIn, pt: ZaayoPoint = Depends(current_point), session: Session = Depends(get_session)):
    """Customer shows the QR at the Zaayo Point -> hand over the sealed bag."""
    token = body.token.strip().upper().replace(" ", "")
    if token and not token.startswith("ZY-"):
        token = "ZY-" + token
    o = session.exec(select(Order).where(Order.qr_token == token)).first()
    if not o:
        fail(404, "qr_not_found", "QR code not found")
    if o.point_id != pt.id:
        fail(403, "qr_other_point", "This order is collected at another Zaayo Point")
    if o.status == "picked":
        fail(400, "qr_already_picked", "This order was already picked up")
    if o.status == "refunded":
        fail(400, "qr_refunded", "This order was refunded")
    now = utcnow()
    o.dropped_at = o.dropped_at or now  # the partner has the bag in hand
    o.status, o.picked_at = "picked", now
    session.add(o)
    session.commit()
    bag = session.get(Bag, o.bag_id)
    return {"ok": True, "message": f"Order #{o.id} handed over",
            "order": order_dict(o, bag, session.get(Shop, bag.shop_id), session, viewer="point")}


@app.get("/demo/points")
def demo_points(session: Session = Depends(get_session)):
    """DEMO: the partner points and their login phones (fake numbers), for the one-click demo login."""
    areas = _areas(session)
    return {"points": [{**point_dict(p, areas.get(p.area_id)), "phone": p.phone}
                       for p in session.exec(select(ZaayoPoint).order_by(ZaayoPoint.id)).all()]}


# ---------------- Voice listing ----------------
class VoiceIn(BaseModel):
    text: str


@app.post("/voice/parse")
def voice_parse(body: VoiceIn):
    if not body.text.strip():
        fail(400, "voice_empty", "Say or type something first")
    return parse_voice(body.text, utcnow())


# ---------------- ZaayoSense ----------------
class ZaayoSenseIn(BaseModel):
    use_sample: bool = True  # True = the shop's own saved history (or the demo sample if it has too little)
    csv_text: str | None = None
    festival: bool = False
    save_csv: bool = False  # also store the uploaded CSV in the shop's sales history


def _history_rows(session: Session, shop_id: int) -> list[SalesHistory]:
    return session.exec(select(SalesHistory).where(SalesHistory.shop_id == shop_id)).all()


def _rows_df(rows: list[SalesHistory]) -> pd.DataFrame:
    return pd.DataFrame([{"date": r.date, "item": r.item, "made_qty": r.made_qty, "sold_qty": r.sold_qty,
                          "unit_price": r.unit_price, "is_festival": r.is_festival} for r in rows])


def _num(x) -> int:
    """CSV cell -> int (blank / bad value -> 0)."""
    try:
        v = float(x)
        return 0 if v != v else max(int(v), 0)  # v != v means NaN
    except (TypeError, ValueError):
        return 0


def _upsert_sales(session: Session, shop_id: int, rows: list[dict]) -> int:
    """Save rows into SalesHistory; the same (date, item) is replaced, never duplicated."""
    n = 0
    for r in rows:
        item = str(r["item"]).strip().lower()[:40]
        if not item:
            continue
        d = r["date"] if isinstance(r["date"], date_type) else pd.to_datetime(r["date"]).date()
        fest = str(r.get("is_festival", False)).strip().lower() in ("1", "true", "yes", "y", "haan")
        for old in session.exec(select(SalesHistory).where(SalesHistory.shop_id == shop_id)
                                .where(SalesHistory.date == d).where(SalesHistory.item == item)).all():
            session.delete(old)
        made = _num(r["made_qty"])
        session.add(SalesHistory(shop_id=shop_id, date=d, item=item, made_qty=made,
                                 sold_qty=min(_num(r["sold_qty"]), made), unit_price=_num(r["unit_price"]),
                                 is_festival=fest))
        n += 1
    session.commit()
    return n


class SalesRowIn(BaseModel):
    item: str = Field(min_length=1, max_length=40)
    made_qty: int = Field(ge=0, le=100000)
    sold_qty: int = Field(ge=0, le=100000)
    unit_price: int = Field(ge=0, le=100000)
    is_festival: bool = False
    date: str | None = None  # default: today (IST)


class SalesIn(BaseModel):
    rows: list[SalesRowIn] = Field(min_length=1, max_length=200)


def _sales_summary(session: Session, shop: Shop) -> dict:
    rows = sorted(_history_rows(session, shop.id), key=lambda r: r.date)
    days = sorted({r.date for r in rows})
    prices = {r.item: r.unit_price for r in rows}  # latest price per item
    return {"days": len(days), "last_date": days[-1].isoformat() if days else None,
            "items": sorted(prices), "prices": prices, "enough": len(days) >= 7}


@app.post("/shop/sales")
def log_sales(body: SalesIn, shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    """Log what was made and sold (e.g. at closing). ZaayoSense learns from this history."""
    today = ist_today()
    rows = []
    for r in body.rows:
        try:
            d = date_type.fromisoformat(r.date) if r.date else today
        except ValueError:
            fail(400, "time_invalid", "Invalid date")
        if d > today:
            fail(400, "sales_future_date", "Sales cannot be logged for a future date")
        rows.append({**r.model_dump(), "date": d})
    saved = _upsert_sales(session, shop.id, rows)
    return {"saved": saved, **_sales_summary(session, shop)}


@app.get("/shop/sales/summary")
def sales_summary(shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    return _sales_summary(session, shop)


@app.post("/zaayo-sense/predict")
def zaayo_sense_predict(body: ZaayoSenseIn, authorization: str = Header(default=""), session: Session = Depends(get_session)):
    try:
        shop = _shop_from_token(authorization, session) if authorization.replace("Bearer", "").strip() else None
        if body.use_sample or not body.csv_text:
            # Shop ki apni history (kam se kam 7 din) ho to wahi, warna Demo Sharma Bakery ka sample
            own = _history_rows(session, shop.id) if shop else []
            if shop and shop.phone != "9000000001" and len({r.date for r in own}) >= 7:
                rows, source = own, "history"
            else:
                demo = demo_shop(session)
                rows, source = (_history_rows(session, demo.id) if demo else []), "sample"
            result = zaayo_sense.recommend(_rows_df(rows), body.festival, target_date=ist_today() + timedelta(days=1))
            result["source"] = source
        else:
            df = zaayo_sense.load_csv(body.csv_text)
            result = zaayo_sense.recommend(df, body.festival)
            result["source"] = "csv"
            if body.save_csv:
                if not shop:
                    fail(401, "shop_login_required", "Shop login required to save history")
                result["saved_rows"] = _upsert_sales(session, shop.id, df.to_dict("records"))
    except ApiError:
        raise
    except SenseError as e:
        fail(400, e.code, str(e), **e.params)
    except Exception:
        fail(400, "csv_unreadable", "Could not read the CSV. Columns: date,item,made_qty,sold_qty,unit_price,is_festival")
    return result


@app.get("/zaayo-sense/sample.csv")
def zaayo_sense_sample_csv():
    if SAMPLE_CSV.exists():
        return PlainTextResponse(SAMPLE_CSV.read_text(encoding="utf-8"), media_type="text/csv")
    fail(404, "sample_csv_missing", "Sample CSV not found")


# ---------------- Donations ----------------
def _don_dict(d: Donation) -> dict:
    return {"id": d.id, "bag_id": d.bag_id, "shop_id": d.shop_id, "route": d.route,
            "route_label": "NGO (people)" if d.route == "ngo" else "Animal feed (gaushala)",
            "ngo_name": d.ngo_name, "qty": d.qty, "value": d.value, "created_at": iso(d.created_at)}


@app.post("/donations/run-closing")
def run_closing(shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    """DEMO button: 'Closing abhi chalao' -> is shop ke saare unsold live bags abhi donate."""
    now = utcnow()
    created = run_auto_donate(session, now, shop_id=shop.id, force=True)
    created += run_auto_donate(session, now)  # baaki shops ke expired bags bhi
    mine = [d for d in created if d.shop_id == shop.id]
    return {"donated": len(mine), "donations": [_don_dict(d) for d in mine],
            "message": f"{len(mine)} bag(s) donated" if mine else "No unsold live bags left"}


@app.get("/shop/donations")
def shop_donations(shop: Shop = Depends(current_shop), session: Session = Depends(get_session)):
    dons = session.exec(select(Donation).where(Donation.shop_id == shop.id).order_by(Donation.created_at.desc())).all()
    bag_titles = {b.id: b.title for b in session.exec(select(Bag).where(Bag.shop_id == shop.id)).all()}
    out = []
    for d in dons:
        x = _don_dict(d)
        x["bag_title"] = bag_titles.get(d.bag_id, "")
        out.append(x)
    return {"donations": out, "total_value": sum(d.value for d in dons), "total_qty": sum(d.qty for d in dons)}


# ---------------- Demo: delivery pilot ----------------
class DeliveryToggleIn(BaseModel):
    enabled: bool


@app.get("/demo/delivery")
def demo_delivery_state(session: Session = Depends(get_session)):
    from .seed import DEMO_DELIVERY_AREA

    process_slots(session)
    area = session.exec(select(Area).where(Area.name == DEMO_DELIVERY_AREA)).first()
    if not area:
        return {"area": None, "slots": []}
    slots = session.exec(select(DeliverySlot).where(DeliverySlot.area_id == area.id).order_by(DeliverySlot.slot_at)).all()
    now = utcnow()
    bag = session.exec(select(Bag).join(Shop, Bag.shop_id == Shop.id).where(Shop.area_id == area.id)
                       .where(Bag.status == "live").where(Bag.qty_left > 0).where(Bag.pickup_end > now)
                       .order_by(Bag.qty_left.desc())).first()
    return {"area": {"id": area.id, "name": area.name, "delivery_enabled": area.delivery_enabled},
            "slots": [slot_dict(session, s) for s in slots], "bag_id": bag.id if bag else None}


@app.post("/demo/delivery")
def demo_delivery_toggle(body: DeliveryToggleIn, session: Session = Depends(get_session)):
    """DEMO admin toggle: delivery on/off for the hostel area. Turning it on adds batch slots (one at 4 of 5)."""
    from .seed import enable_demo_delivery

    enable_demo_delivery(session, body.enabled)
    return demo_delivery_state(session)


@app.post("/demo/slots/{slot_id}/cutoff")
def demo_slot_cutoff(slot_id: int, session: Session = Depends(get_session)):
    """DEMO: run the slot cut-off now (confirms if full, otherwise fails and applies each order's fallback)."""
    slot = session.get(DeliverySlot, slot_id)
    if not slot:
        fail(404, "slot_not_found", "Slot not found")
    now = utcnow()
    if slot.status == "open":
        slot.cutoff_at = now
        session.add(slot)
        session.commit()
        process_slots(session, now)
    session.refresh(slot)
    return slot_dict(session, slot)


# ---------------- Demo reset ----------------
@app.post("/demo/reset")
def demo_reset():
    reset_demo()
    return {"ok": True, "message": "Demo data reset with fresh bags"}
