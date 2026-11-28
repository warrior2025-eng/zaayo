"""DEMO seed data. Sab kuch "Demo ..." naam se hai — ye asli traction NAHI hai.

- DB khaali ho to startup pe apne aap chalta hai.
- /demo/reset bhi isi ko call karta hai.
- Pickup windows realistic hote hain: :00/:30 pe, 10 am - 11:30 pm (IST) ke beech.
  Din me reset karo to bags "abhi" ke aas-paas (price drops live dikhte hain);
  raat/subah reset karo to shaam 7 baje wale bags bante hain.
"""
import csv
import random
import secrets
from datetime import date, datetime, time, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy import delete, or_
from sqlmodel import Session, select

from .db import BACKEND_DIR, engine
from .models import NGO, Area, Bag, DeliveryJob, DeliverySlot, Donation, Order, SalesHistory, Shop
from .points import ensure_points, point_for_shop, uses_point
from .pricing import price_info
from .timeutil import ist_to_utc, ist_today, to_ist, utcnow
from .donate import run_auto_donate
from .trust import refresh_trust

SAMPLE_CSV = BACKEND_DIR / "sample_data" / "sales_history_sample.csv"

DEMO_SHOP_PHONE = "9000000001"
DEMO_CUSTOMER_PHONE = "9000000002"

SHOPS = [
    # phone, name, type, address, lat, lng, food_type, donate_route
    ("9000000001", "Demo Sharma Bakery", "bakery", "Demo address, Abu Lane, Meerut", 28.9902, 77.7123, "egg", "ngo"),
    ("9000000011", "Demo Gupta Sweets", "mithai", "Demo address, Begum Bridge, Meerut", 28.9930, 77.7020, "veg", "ngo"),
    ("9000000012", "Demo Chai Point Cafe", "cafe", "Demo address, Shastri Nagar, Meerut", 28.9790, 77.7150, "veg", "ngo"),
    ("9000000013", "Demo College Canteen", "canteen", "Demo address, Garh Road, Meerut", 28.9700, 77.7000, "nonveg", "ngo"),
    ("9000000014", "Demo Jain Sweets", "mithai", "Demo address, Sadar Bazaar, Meerut", 28.9890, 77.6950, "jain", "ngo"),
    ("9000000015", "Demo Annapurna Caterers", "caterer", "Demo address, Pallavpuram, Meerut", 28.9750, 77.6900, "nonveg", "animal_feed"),
]

# Meerut areas (stable: created once, never deleted). Delivery is OFF everywhere by default (pickup-only pilot).
AREAS = [
    ("Abu Lane", 28.9902, 77.7123),
    ("Begum Bridge", 28.9930, 77.7020),
    ("Shastri Nagar", 28.9790, 77.7150),
    ("Garh Road", 28.9700, 77.7000),  # university hostels: the demo delivery area
    ("Sadar Bazaar", 28.9890, 77.6950),
    ("Pallavpuram", 28.9750, 77.6900),
]
SHOP_AREAS = ["Abu Lane", "Begum Bridge", "Shastri Nagar", "Garh Road", "Sadar Bazaar", "Pallavpuram"]
PUBLIC_SHOPS = {"9000000001", "9000000012"}  # Sharma Bakery + Chai Point Cafe show their name; others are Mystery Shops
DEMO_DELIVERY_AREA = "Garh Road"

NGOS = [
    ("Demo Meerut Food Bank", 28.9800, 77.7100, "ngo"),
    ("Demo Helping Hands NGO", 28.9950, 77.6990, "ngo"),
    ("Demo Community Kitchen Trust", 28.9700, 77.7200, "ngo"),
    ("Demo Cow Shelter", 29.0000, 77.7300, "animal_feed"),
]

# (shop_index, title, food_type, original, min_price, qty, start_offset_min, end_offset_min, packed_before_start_min)
# Offsets demo_anchor() se minutes me (sab 30 ke multiple, taaki time 7:00 / 7:30 jaisa saaf dikhe)
LIVE_BAGS = [
    (0, "Demo Mixed Bakery Bag", "veg", 200, 60, 5, -60, 120, 30),
    (0, "Demo Bread & Egg Bun Bag", "egg", 150, 50, 4, -30, 150, 60),
    (1, "Demo Sweets Box", "veg", 300, 120, 6, -120, 60, 30),
    (1, "Demo Rasgulla Pack", "veg", 160, 50, 3, 30, 180, 60),
    (2, "Demo Snacks Bag (Samosa, Kachori)", "veg", 120, 40, 8, -60, 90, 30),
    (3, "Demo Thali Bag", "veg", 140, 50, 10, -60, 60, 30),
    (4, "Demo Jain Sweets Box", "jain", 250, 90, 5, -30, 150, 60),
    (4, "Demo Jain Snacks Bag", "jain", 120, 45, 6, -90, 60, 30),
    (5, "Demo Paneer Curry + Roti Bag", "veg", 160, 55, 8, 0, 180, 30),
    (5, "Demo Chicken Biryani Bag", "nonveg", 180, 60, 4, 30, 180, 60),
]
BUSINESS_START = time(10, 0)  # isse pehle demo bags nahi
LAST_ANCHOR = time(20, 30)  # anchor + 180 min = 11:30 pm (sabse late pickup end)
EVENING_ANCHOR = time(19, 0)


def floor_30(dt: datetime) -> datetime:
    """Neeche ke :00 / :30 pe round. IST = UTC+5:30, isliye UTC me round karna IST me bhi :00/:30 deta hai."""
    return dt.replace(minute=0 if dt.minute < 30 else 30, second=0, microsecond=0)


def previous_evening_window(now_utc: datetime) -> tuple[datetime, datetime, datetime]:
    """Sabse recent 7-10 pm (IST) window jo khatam ho chuki ho; packed usi din subah 9 baje (UTC naive)."""
    ist = to_ist(now_utc).replace(tzinfo=None)
    day = ist.date() if ist.time() >= time(22, 0) else ist.date() - timedelta(days=1)
    start = datetime.combine(day, time(19, 0))
    return ist_to_utc(start), ist_to_utc(start + timedelta(hours=3)), ist_to_utc(datetime.combine(day, time(9, 0)))


def demo_anchor(now_utc: datetime) -> datetime:
    """Demo bags ka centre time (UTC naive).
    10:00-20:30 IST: abhi (round karke) -> pickup chal raha hota hai, price drops live.
    Baaki time (raat/subah): agla shaam 7:00 IST -> realistic evening window."""
    ist = floor_30(to_ist(now_utc).replace(tzinfo=None))
    if BUSINESS_START <= ist.time() <= LAST_ANCHOR:
        return ist_to_utc(ist)
    day = ist.date() if ist.time() < EVENING_ANCHOR else ist.date() + timedelta(days=1)
    return ist_to_utc(datetime.combine(day, EVENING_ANCHOR))

# Sales history ke 5 items: (naam, base demand per din, price ₹)
ITEMS = [("samosa", 40, 15), ("paneer patty", 25, 30), ("rasgulla", 30, 20), ("bread loaf", 18, 40), ("pastry", 15, 50)]
WEEKDAY_MULT = [0.8, 0.75, 0.85, 0.9, 1.05, 1.2, 1.25]  # Mon..Sun (weekend pe zyada bikta hai)


def generate_sales_history(end_day: date, shop_ids=(1, 2), days: int = 45) -> list[dict]:
    """45 din ka DEMO data: shops roz lagbhag same (zyada) banati hain, bikri weekday pe depend karti hai."""
    rng = random.Random(42)  # fixed seed -> har baar same data
    start = end_day - timedelta(days=days - 1)
    festival_days = {start + timedelta(days=14), start + timedelta(days=33)}  # 2 tyohaar
    scales = {shop_ids[0]: 1.0, shop_ids[1]: 0.8}
    rows = []
    for i in range(days):
        d = start + timedelta(days=i)
        fest = d in festival_days
        for shop_id in shop_ids:
            s = scales[shop_id]
            for item, base, price in ITEMS:
                demand = base * s * WEEKDAY_MULT[d.weekday()] * (1.8 if fest else 1.0) * rng.uniform(0.9, 1.1)
                # Over-production: roz ~60% zyada banate hain (yahi barbadi hai)
                made = round(base * s * (2.1 if fest else 1.6) * rng.uniform(0.95, 1.05))
                sold = min(made, round(demand))
                rows.append({"shop_id": shop_id, "date": d.isoformat(), "item": item, "made_qty": made,
                             "sold_qty": sold, "unit_price": price, "is_festival": fest})
    return rows


def write_sample_csv(rows: list[dict]) -> None:
    SAMPLE_CSV.parent.mkdir(parents=True, exist_ok=True)
    first_shop = rows[0]["shop_id"] if rows else 1
    with open(SAMPLE_CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["date", "item", "made_qty", "sold_qty", "unit_price", "is_festival"])
        w.writeheader()
        for r in rows:
            if r["shop_id"] == first_shop:  # CSV me sirf Demo Sharma Bakery ka data
                w.writerow({k: r[k] for k in w.fieldnames})


def new_token() -> str:
    return "ZY-" + secrets.token_hex(4).upper()


def seed_all(session: Session) -> None:
    now = utcnow()
    now_r = floor_30(now)  # past orders/donations bhi saaf time pe
    anchor = demo_anchor(now)

    def m(minutes: int):
        return anchor + timedelta(minutes=minutes)

    # 1) Areas + shops (most demo shops are anonymous "Mystery Shops", two are public)
    areas = ensure_areas(session)
    ensure_points(session)  # Zaayo Points: mystery shops hand pickups over here
    shops = [Shop(phone=p, name=n, type=t, address=a, lat=la, lng=lo, fssai_no=f"DEMO-{1001 + i}",
                  food_type=ft, donate_route=dr, show_name=p in PUBLIC_SHOPS, area_id=areas[SHOP_AREAS[i]].id)
             for i, (p, n, t, a, la, lo, ft, dr) in enumerate(SHOPS)]
    session.add_all(shops)
    # 2) NGOs + gaushala
    session.add_all([NGO(name=n, lat=la, lng=lo, type=t) for n, la, lo, t in NGOS])
    session.commit()
    for s in shops:
        session.refresh(s)

    # 3) 10 live bags, demo_anchor ke relative
    for si, title, ft, orig, mn, qty, so, eo, pb in LIVE_BAGS:
        session.add(Bag(shop_id=shops[si].id, title=title, food_type=ft, original_value=orig, min_price=mn,
                        qty_total=qty, qty_left=qty, pickup_start=m(so), pickup_end=m(eo), packed_at=m(so - pb)))

    # 3b) Pichhli shaam (7-10 pm) ka unsold bag, subah 9 baje pack hua (12+ ghante purana)
    #     -> reset ke turant baad auto-donate ise 12-hour rule se ANIMAL FEED (gaushala) bhejta hai
    old_start, old_end, old_packed = previous_evening_window(now)
    session.add(Bag(shop_id=shops[0].id, title="Demo Day-old Bread Bag", food_type="veg", original_value=100,
                    min_price=30, qty_total=3, qty_left=3, pickup_start=old_start, pickup_end=old_end,
                    packed_at=old_packed))

    # 4) Purane (past) bags + orders, taaki Trust Score aur dashboard khaali na ho
    # (shop_index, days_ago, title, original, [(rating, on_time) ya None, ...])  -> 6 rated orders
    past = [
        (0, 1, "Demo Bakery Bag", 200, [(5, True), (4, True)]),
        (0, 3, "Demo Pastry Bag", 180, [None, None, None]),
        (0, 6, "Demo Bakery Bag", 200, [None, None]),
        (0, 8, "Demo Bread Bag", 150, [None, None, None]),
        (0, 10, "Demo Pastry Bag", 180, [None, None, None, None]),
        (0, 13, "Demo Bakery Bag", 200, [None, None, None]),
        (0, 16, "Demo Bread & Bun Bag", 150, [None, None, None, None]),
        (0, 19, "Demo Bakery Bag", 200, [None, None, None]),
        (0, 23, "Demo Pastry Bag", 180, [None, None, None, None]),
        (0, 27, "Demo Bakery Bag", 200, [None, None, None]),
        (1, 2, "Demo Sweets Box", 300, [(5, True), (4, False)]),
        (2, 1, "Demo Snacks Bag", 120, [(4, True)]),
        (3, 4, "Demo Thali Bag", 140, [(3, True)]),
    ]
    customers = [DEMO_CUSTOMER_PHONE, "9000000003", "9000000004", "9000000005"]
    for si, days_ago, title, orig, ratings in past:
        start = now_r - timedelta(days=days_ago, hours=2)
        bag = Bag(shop_id=shops[si].id, title=title, food_type="veg", original_value=orig,
                  min_price=int(orig * 0.35), qty_total=len(ratings), qty_left=0, pickup_start=start,
                  pickup_end=start + timedelta(hours=3), packed_at=start - timedelta(minutes=30),
                  status="sold_out", created_at=start)
        session.add(bag)
        session.commit()
        session.refresh(bag)
        point = point_for_shop(session, shops[si]) if uses_point(shops[si]) else None
        for k, r in enumerate(ratings):
            # Demo customer gets the rated orders; unrated past orders go to other demo customers (clean "My orders")
            phone = DEMO_CUSTOMER_PHONE if r else customers[1 + k % (len(customers) - 1)]
            session.add(Order(bag_id=bag.id, customer_phone=phone, qty=1,
                              amount=int(orig * 0.5), status="picked", qr_token=new_token(),
                              rating=r[0] if r else None, on_time=r[1] if r else None,
                              created_at=start + timedelta(minutes=20 + k * 10),
                              point_id=point.id if point else None,
                              dropped_at=start - timedelta(minutes=10) if point else None,
                              picked_at=start + timedelta(minutes=60 + k * 10)))

    # 5) Purane donations (dashboard ke liye)
    for si, days_ago, route, ngo_name, qty, orig in [
        (0, 2, "ngo", "Demo Meerut Food Bank", 3, 150),
        (0, 5, "animal_feed", "Demo Cow Shelter", 2, 100),
        (1, 4, "ngo", "Demo Helping Hands NGO", 2, 300),
    ]:
        t = now_r - timedelta(days=days_ago)
        bag = Bag(shop_id=shops[si].id, title="Demo Closing Bag", food_type="veg", original_value=orig,
                  min_price=int(orig * 0.35), qty_total=qty, qty_left=0, pickup_start=t - timedelta(hours=3),
                  pickup_end=t, packed_at=t - timedelta(hours=4), status="donated", created_at=t)
        session.add(bag)
        session.commit()
        session.refresh(bag)
        session.add(Donation(bag_id=bag.id, shop_id=shops[si].id, route=route, ngo_name=ngo_name,
                             qty=qty, value=qty * orig, created_at=t))

    # 6) 45 din ki sales history (kal tak), Sharma Bakery + Gupta Mithai
    yesterday = ist_today(now) - timedelta(days=1)
    rows = generate_sales_history(yesterday, shop_ids=(shops[0].id, shops[1].id))
    session.add_all([SalesHistory(shop_id=r["shop_id"], date=date.fromisoformat(r["date"]), item=r["item"],
                                  made_qty=r["made_qty"], sold_qty=r["sold_qty"], unit_price=r["unit_price"],
                                  is_festival=r["is_festival"]) for r in rows])
    session.commit()

    if not SAMPLE_CSV.exists():
        try:
            write_sample_csv(rows)
        except OSError:
            pass  # read-only disk (jaise Vercel) pe skip

    refresh_trust(session)
    # Jo bag pehle se expire hai (Day-old Bread) use turant donate karo, taaki wo kabhi "live" na dikhe
    run_auto_donate(session, now)
    from . import config

    if config.DEMO_DELIVERY_ON:  # demo: customers can try delivery in the hostel area right away
        enable_demo_delivery(session, True)


DEMO_PHONES = [s[0] for s in SHOPS]


def demo_shop(session: Session) -> Shop | None:
    """Demo Sharma Bakery (ZaayoSense ka default sample data isi ka hai)."""
    return session.exec(select(Shop).where(Shop.phone == DEMO_SHOP_PHONE)).first()


def seed_if_empty() -> bool:
    with Session(engine) as session:
        if demo_shop(session):
            return False
        try:
            seed_all(session)
        except IntegrityError:
            # Do serverless instances ne ek saath seed kiya -> doosre ka data already hai
            session.rollback()
            return False
        print("[seed] Demo data ban gaya")
        return True


def ensure_areas(session: Session) -> dict[str, Area]:
    """Create the Meerut areas once (stable ids, so registered shops keep their area)."""
    have = {a.name: a for a in session.exec(select(Area)).all()}
    for name, lat, lng in AREAS:
        if name not in have:
            a = Area(name=name, lat=lat, lng=lng)
            session.add(a)
            have[name] = a
    session.commit()
    for a in have.values():
        session.refresh(a)
    return have


def _next_slot_time(now_utc: datetime) -> datetime:
    """9:30 pm IST tonight; if that cut-off (8:30 pm) is too close, about 2 hours from now on a :00/:30 mark."""
    ist = to_ist(now_utc).replace(tzinfo=None)
    target = datetime.combine(ist.date(), time(21, 30))
    if target - timedelta(minutes=70) < ist:
        target = floor_30(ist + timedelta(hours=2, minutes=30))
    return ist_to_utc(target)


def enable_demo_delivery(session: Session, enabled: bool) -> None:
    """DEMO admin toggle for the hostel area. On: adds two batch slots (4 of 5 and 2 of 5 orders already joined)."""
    from . import config
    from .delivery import delivery_fee_for, money_breakdown
    from .donate import haversine_km

    area = ensure_areas(session)[DEMO_DELIVERY_AREA]
    area.delivery_enabled = enabled
    session.add(area)
    session.commit()
    if not enabled:
        return
    now = utcnow()
    if session.exec(select(DeliverySlot).where(DeliverySlot.area_id == area.id).where(DeliverySlot.cutoff_at > now)
                    .where(DeliverySlot.status != "failed")).first():
        return  # slots already set up
    shop = session.exec(select(Shop).where(Shop.area_id == area.id).where(Shop.phone.in_(DEMO_PHONES))).first()
    bag = shop and session.exec(select(Bag).where(Bag.shop_id == shop.id).where(Bag.status == "live")
                                .where(Bag.qty_left > 0).order_by(Bag.qty_left.desc())).first()
    slot_at = _next_slot_time(now)
    plan = [  # (name, address, lat, lng, minutes after first slot, prefilled orders, fallbacks)
        ("Demo Boys Hostel, Block A", "Demo hostel gate, Garh Road, Meerut", 28.9668, 77.6985, 0, 4, ["pickup", "refund", "pickup", "pickup"]),
        ("Demo Girls PG, Lane 3", "Demo PG reception, Garh Road, Meerut", 28.9722, 77.7041, 60, 2, ["refund", "pickup"]),
    ]
    customers = ["9000000003", "9000000004", "9000000005", "9000000006"]
    for name, address, lat, lng, plus, prefill, fallbacks in plan:
        at = slot_at + timedelta(minutes=plus)
        slot = DeliverySlot(area_id=area.id, name=name, address=address, lat=lat, lng=lng, slot_at=at,
                            cutoff_at=at - timedelta(minutes=config.SLOT_CUTOFF_MINUTES), min_orders=config.SLOT_MIN_ORDERS)
        session.add(slot)
        session.commit()
        session.refresh(slot)
        if not bag:
            continue
        price = price_info(bag.original_value, bag.min_price, bag.pickup_start, bag.pickup_end, now)["current_price"]
        fee = delivery_fee_for(haversine_km(shop.lat, shop.lng, lat, lng))
        for k in range(min(prefill, bag.qty_left)):
            m = money_breakdown(price, fee)
            session.add(Order(bag_id=bag.id, customer_phone=customers[k % len(customers)], qty=1, amount=m["total"],
                              bag_amount=price, delivery_fee=fee, commission=m["commission"], fulfilment="delivery",
                              delivery_address=f"{name}, room {101 + k}", slot_id=slot.id, slot_fallback=fallbacks[k],
                              status="paid", qr_token=new_token(), created_at=now))
            bag.qty_left -= 1
        if bag.qty_left == 0:
            bag.status = "sold_out"
        session.add(bag)
        session.commit()


def delete_demo_data(session: Session) -> None:
    """Sirf DEMO data hatao (demo shop phones + "Demo ..." NGOs). Registered shops ka data safe rehta hai."""
    shop_ids = [s.id for s in session.exec(select(Shop).where(Shop.phone.in_(DEMO_PHONES))).all()]
    if shop_ids:
        demo_bags = select(Bag.id).where(Bag.shop_id.in_(shop_ids))
        demo_orders = select(Order.id).where(Order.bag_id.in_(demo_bags))
        session.execute(delete(DeliveryJob).where(DeliveryJob.order_id.in_(demo_orders)))
        session.execute(delete(Order).where(Order.bag_id.in_(demo_bags)))
        session.execute(delete(Donation).where(or_(Donation.shop_id.in_(shop_ids), Donation.bag_id.in_(demo_bags))))
        session.execute(delete(Bag).where(Bag.shop_id.in_(shop_ids)))
        session.execute(delete(SalesHistory).where(SalesHistory.shop_id.in_(shop_ids)))
        session.execute(delete(Shop).where(Shop.id.in_(shop_ids)))
    session.execute(delete(NGO).where(NGO.name.like("Demo %")))
    session.execute(delete(DeliverySlot).where(DeliverySlot.name.like("Demo %")))
    for a in session.exec(select(Area)).all():  # pilot default: pickup only
        a.delivery_enabled = False
        session.add(a)
    session.commit()


def demo_has_live_bags(session: Session) -> bool:
    """True while at least one demo bag can still be booked (live, not over)."""
    return session.exec(select(Bag.id).join(Shop, Shop.id == Bag.shop_id).where(Shop.phone.in_(DEMO_PHONES))
                        .where(Bag.status == "live").where(Bag.qty_left > 0).where(Bag.pickup_end > utcnow())
                        .limit(1)).first() is not None


def reset_demo() -> None:
    """Demo data fresh karo. Registered (non-demo) shops, unke bags aur orders nahi chhue jaate."""
    with Session(engine) as session:
        delete_demo_data(session)
        seed_all(session)


if __name__ == "__main__":
    # python -m app.seed  -> sample CSV dobara likho
    write_sample_csv(generate_sales_history(ist_today() - timedelta(days=1)))
    print(f"CSV likhi: {SAMPLE_CSV}")
