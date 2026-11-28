"""Zaayo Points: the shop stays private even after booking.

Why: if a customer collects at the shop, they learn which shop sells cheap surplus and may tell everyone,
which hurts the shop's full-price sales. So for Mystery Shops (show_name off):
- pickup is at a neutral Zaayo Point in the shop's area (a partner chai stall, chemist or hostel gate);
- the shop drops a sealed, plain Zaayo bag there before the pickup window; the partner hands it over on the QR;
- delivery is by a partner rider (the customer never sees the shop either way);
- the customer only sees an anonymous shop code (e.g. Z-K7Q4), the category, area, Trust Score and
  "FSSAI verified". Ratings and complaints go through Zaayo, so the shop stays accountable.
If no Zaayo Point is near a mystery shop, pickup falls back to the shop counter and the shop is shown.
"""
import hashlib

from sqlmodel import Session, select

from .donate import haversine_km
from .models import Area, Order, Shop, ZaayoPoint

POINT_MAX_KM = 3.0  # a point must be this close to the shop to serve it

# DEMO partner points, one per Meerut area: (area, phone, name, address, lat, lng). Not real businesses.
POINTS = [
    ("Abu Lane", "9100000001", "Demo Zaayo Point · Raju Chai Stall", "Demo address, near Abu Lane chowk, Meerut", 28.9934, 77.7150),
    ("Begum Bridge", "9100000002", "Demo Zaayo Point · City Chemist", "Demo address, Begum Bridge road, Meerut", 28.9962, 77.7046),
    ("Shastri Nagar", "9100000003", "Demo Zaayo Point · Sector 2 Kirana", "Demo address, Shastri Nagar market, Meerut", 28.9758, 77.7178),
    ("Garh Road", "9100000004", "Demo Zaayo Point · University Gate Kiosk", "Demo address, university gate, Garh Road, Meerut", 28.9672, 77.7029),
    ("Sadar Bazaar", "9100000005", "Demo Zaayo Point · Sadar Paan & Tea", "Demo address, Sadar Bazaar crossing, Meerut", 28.9921, 77.6979),
    ("Pallavpuram", "9100000006", "Demo Zaayo Point · Phase 1 Dairy Booth", "Demo address, Pallavpuram Phase 1, Meerut", 28.9720, 77.6872),
]

_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L


def shop_code(shop: Shop) -> str:
    """Stable anonymous code (from the phone, so it survives a demo reset). Used for ratings and complaints."""
    h = int(hashlib.sha256(f"zaayo-shop:{shop.phone}".encode()).hexdigest(), 16)
    chars = []
    for _ in range(4):
        h, r = divmod(h, len(_CODE_ALPHABET))
        chars.append(_CODE_ALPHABET[r])
    return "Z-" + "".join(chars)


def ensure_points(session: Session) -> None:
    """Create the demo Zaayo Points once (stable ids; a demo reset does not touch them)."""
    have = {p.phone for p in session.exec(select(ZaayoPoint)).all()}
    areas = {a.name: a for a in session.exec(select(Area)).all()}
    added = False
    for area, phone, name, address, lat, lng in POINTS:
        if phone not in have and area in areas:
            session.add(ZaayoPoint(area_id=areas[area].id, phone=phone, name=name, address=address, lat=lat, lng=lng))
            added = True
    if added:
        session.commit()


def point_for_shop(session: Session, shop: Shop) -> ZaayoPoint | None:
    """Nearest active point in the shop's area (or any active point within POINT_MAX_KM)."""
    pts = session.exec(select(ZaayoPoint).where(ZaayoPoint.active == True)).all()  # noqa: E712
    same_area = [p for p in pts if shop.area_id and p.area_id == shop.area_id]
    pool = same_area or pts
    best = min(pool, key=lambda p: haversine_km(shop.lat, shop.lng, p.lat, p.lng), default=None)
    if best and haversine_km(shop.lat, shop.lng, best.lat, best.lng) <= POINT_MAX_KM:
        return best
    return None


def uses_point(shop: Shop) -> bool:
    """Mystery shops hand pickups over at a Zaayo Point."""
    return not shop.show_name


def point_dict(p: ZaayoPoint, area: Area | None = None) -> dict:
    return {"id": p.id, "name": p.name, "address": p.address, "lat": p.lat, "lng": p.lng, "hours": p.hours,
            "area_name": area.name if area else None}


def assign_point(session: Session, order: Order, shop: Shop) -> None:
    """Set the pickup point on a mystery-shop pickup order (no-op for public shops or if no point is near)."""
    if order.fulfilment == "pickup" and uses_point(shop) and not order.point_id:
        p = point_for_shop(session, shop)
        order.point_id = p.id if p else None
