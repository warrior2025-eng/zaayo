"""Auto-Donate: closing ke baad bache bags ko donate karo.

Rule:
- pickup_end nikal gaya aur bag abhi bhi 'live' hai -> donate
- packed_at 12 ghante se purana -> sirf animal_feed (insaan ke liye safe nahi)
- warna shop ka donate_route, aur sabse paas wala (haversine) NGO/gaushala
"""
import math
from datetime import datetime, timedelta

from sqlmodel import Session, select

from .models import NGO, Bag, Donation, Shop

STALE_AFTER = timedelta(hours=12)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Do points ke beech ki doori (km), earth ko gola maan ke."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def choose_route(packed_at: datetime, shop_route: str, now: datetime) -> str:
    """12 ghante se purana khana -> hamesha animal_feed (food safety)."""
    if now - packed_at > STALE_AFTER:
        return "animal_feed"
    return shop_route if shop_route in ("ngo", "animal_feed") else "ngo"


def nearest_ngo(ngos: list[NGO], lat: float, lng: float, route: str) -> NGO | None:
    options = [n for n in ngos if n.type == route] or ngos
    if not options:
        return None
    return min(options, key=lambda n: haversine_km(lat, lng, n.lat, n.lng))


def run_auto_donate(session: Session, now: datetime, shop_id: int | None = None, force: bool = False) -> list[Donation]:
    """force=False: background loop, sirf jinka pickup_end nikal gaya.
    force=True : 'Closing abhi chalao (demo)' button, is shop ke saare live bags abhi donate."""
    q = select(Bag, Shop).where(Bag.shop_id == Shop.id).where(Bag.status == "live").where(Bag.qty_left > 0)
    if shop_id is not None:
        q = q.where(Bag.shop_id == shop_id)
    rows = session.exec(q).all()
    ngos = session.exec(select(NGO)).all()

    created = []
    for bag, shop in rows:
        if not force and bag.pickup_end > now:
            continue  # abhi pickup chal raha hai
        route = choose_route(bag.packed_at, shop.donate_route, now)
        ngo = nearest_ngo(ngos, shop.lat, shop.lng, route)
        d = Donation(bag_id=bag.id, shop_id=shop.id, route=route,
                     ngo_name=ngo.name if ngo else "Demo Local NGO",
                     qty=bag.qty_left, value=bag.qty_left * bag.original_value, created_at=now)
        bag.status = "donated"
        bag.qty_left = 0
        session.add(d)
        session.add(bag)
        created.append(d)
    session.commit()
    for d in created:
        session.refresh(d)
    return created
