"""Pickup / delivery: fees, partner riders (behind a provider interface) and hostel/PG batch slots.

Rules:
- Pickup is the default and free.
- Delivery fee = base + per km. The customer pays all of it (separate line); it goes to the delivery partner.
- Zaayo commission is on the bag price only, so it is identical for pickup and delivery.
- Zaayo has no riders. A DeliveryProvider (partner API) does the delivery; the demo uses DemoPartnerProvider.
- Batch slots confirm at SLOT_MIN_ORDERS orders. At the cut-off, an unfilled slot fails and each order falls back
  to pickup (delivery fee refunded) or a full refund, as the customer chose at booking.
"""
import math
import secrets
from datetime import datetime
from typing import Protocol

from sqlmodel import Session, select

from . import config
from .donate import haversine_km
from .models import Area, Bag, DeliveryJob, DeliverySlot, Order, Shop
from .points import assign_point
from .timeutil import utcnow


# ---------------- Money ----------------
def commission_for(bag_amount: int) -> int:
    """Zaayo fee on the bag price only (never on the delivery fee)."""
    return int(round(bag_amount * config.COMMISSION_RATE))


def delivery_fee_for(distance_km: float) -> int:
    """Base fee + per-km fee, rounded up to whole km (min 1 km)."""
    return config.DELIVERY_BASE_FEE + config.DELIVERY_PER_KM * max(1, math.ceil(distance_km))


def money_breakdown(bag_amount: int, delivery_fee: int) -> dict:
    commission = commission_for(bag_amount)
    return {"bag_amount": bag_amount, "delivery_fee": delivery_fee, "total": bag_amount + delivery_fee,
            "commission": commission, "shop_payout": bag_amount - commission}


# ---------------- Areas ----------------
def area_for_shop(session: Session, shop: Shop) -> Area | None:
    if shop.area_id:
        return session.get(Area, shop.area_id)
    return None


def nearest_area(session: Session, lat: float, lng: float, within_km: float = 5) -> Area | None:
    areas = session.exec(select(Area)).all()
    best = min(areas, key=lambda a: haversine_km(lat, lng, a.lat, a.lng), default=None)
    if best and haversine_km(lat, lng, best.lat, best.lng) <= within_km:
        return best
    return None


# ---------------- Partner riders ----------------
class DeliveryProvider(Protocol):
    """Plug a real partner (Dunzo/Porter/Shadowfax-style API) in by implementing these two calls."""

    name: str

    def create_job(self, order: Order, pickup: tuple[float, float], drop: tuple[float, float] | None) -> dict:
        """Book a rider. Returns {external_ref, rider_name, rider_phone, status}."""

    def next_status(self, current: str) -> str:
        """Demo only: move the job one step forward."""


class DemoPartnerProvider:
    """Simulated partner. Assigns a fake rider immediately; status moves Assigned -> Picked up -> Delivered."""

    name = "demo-partner"
    STEPS = ["assigned", "picked_up", "delivered"]

    def create_job(self, order: Order, pickup, drop) -> dict:
        n = secrets.randbelow(90) + 10
        return {"external_ref": f"DEMO-RIDE-{secrets.token_hex(3).upper()}", "rider_name": f"Demo Partner Rider {n}",
                "rider_phone": f"90000{n:02d}xxx", "status": "assigned"}

    def next_status(self, current: str) -> str:
        i = self.STEPS.index(current) if current in self.STEPS else 0
        return self.STEPS[min(i + 1, len(self.STEPS) - 1)]


PROVIDER: DeliveryProvider = DemoPartnerProvider()


def ensure_job(session: Session, order: Order, shop: Shop, drop: tuple[float, float] | None) -> DeliveryJob:
    job = session.exec(select(DeliveryJob).where(DeliveryJob.order_id == order.id)).first()
    if job:
        return job
    data = PROVIDER.create_job(order, (shop.lat, shop.lng), drop)
    job = DeliveryJob(order_id=order.id, provider=PROVIDER.name, **data)
    session.add(job)
    return job


def advance_job(session: Session, job: DeliveryJob) -> DeliveryJob:
    job.status = PROVIDER.next_status(job.status)
    job.updated_at = utcnow()
    session.add(job)
    return job


# ---------------- Batch slots ----------------
def slot_orders(session: Session, slot_id: int) -> list[Order]:
    """Orders counting towards a slot (paid or picked, still delivery)."""
    return session.exec(select(Order).where(Order.slot_id == slot_id).where(Order.fulfilment == "delivery")
                        .where(Order.status.in_(("paid", "picked")))).all()


def slot_dict(session: Session, slot: DeliverySlot, shop: Shop | None = None) -> dict:
    from .timeutil import iso

    joined = sum(o.qty for o in slot_orders(session, slot.id))
    d = {"id": slot.id, "name": slot.name, "address": slot.address, "slot_at": iso(slot.slot_at),
         "cutoff_at": iso(slot.cutoff_at), "min_orders": slot.min_orders, "joined": joined, "status": slot.status}
    if shop:
        d["fee"] = delivery_fee_for(haversine_km(shop.lat, shop.lng, slot.lat, slot.lng))
    return d


def maybe_confirm_slot(session: Session, slot: DeliverySlot) -> bool:
    """Confirm when the minimum is reached; then book a partner rider job for every order in the slot."""
    if slot.status != "open":
        return slot.status == "confirmed"
    orders = slot_orders(session, slot.id)
    if sum(o.qty for o in orders) < slot.min_orders:
        return False
    slot.status = "confirmed"
    session.add(slot)
    for o in orders:
        bag = session.get(Bag, o.bag_id)
        ensure_job(session, o, session.get(Shop, bag.shop_id), (slot.lat, slot.lng))
    return True


def process_slots(session: Session, now: datetime | None = None) -> list[int]:
    """At the cut-off, fail unfilled slots and apply each order's fallback. Returns failed slot ids."""
    now = now or utcnow()
    failed = []
    for slot in session.exec(select(DeliverySlot).where(DeliverySlot.status == "open")
                             .where(DeliverySlot.cutoff_at <= now)).all():
        if maybe_confirm_slot(session, slot):
            continue
        slot.status = "failed"
        session.add(slot)
        for o in slot_orders(session, slot.id):
            if o.slot_fallback == "refund":
                o.status = "refunded"  # demo refund of the full amount
                bag = session.get(Bag, o.bag_id)
                if bag and bag.status in ("live", "sold_out"):
                    bag.qty_left += o.qty
                    bag.status = "live"
                    session.add(bag)
            else:  # default: switch to pickup, delivery fee refunded (demo)
                o.fulfilment = "pickup"
                o.amount = (o.bag_amount if o.bag_amount is not None else o.amount - o.delivery_fee)
                o.delivery_fee = 0
                bag = session.get(Bag, o.bag_id)
                shop = bag and session.get(Shop, bag.shop_id)
                if shop:
                    assign_point(session, o, shop)  # mystery shop: pickup at its Zaayo Point, not the shop
            session.add(o)
        failed.append(slot.id)
    session.commit()
    return failed
