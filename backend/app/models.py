"""Database tables (SQLModel). Saare datetimes UTC me (bina timezone) store hote hain."""
from datetime import date
from typing import Optional

from pydantic import NaiveDatetime  # UTC time, bina timezone ke (SQLite + Postgres dono pe same)
from sqlmodel import Field, SQLModel

from .timeutil import utcnow


class Shop(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    phone: str = Field(index=True, unique=True)
    name: str
    type: str  # bakery | mithai | cafe | canteen | caterer
    address: str
    lat: float
    lng: float
    fssai_no: str
    food_type: str = "veg"  # veg | jain | egg | nonveg
    donate_route: str = "ngo"  # ngo | animal_feed
    trust_score: float = 80.0
    # Mystery Shop (default): name/address never shown to customers, not even after booking.
    # Pickup happens at a Zaayo Point and delivery by a partner rider. The shop can opt in to show its name.
    show_name: bool = False
    area_id: Optional[int] = None  # Area this shop belongs to (for area name + delivery flag)


class Area(SQLModel, table=True):
    """A neighbourhood. Delivery is switched on per area (off by default: Meerut pilot is pickup only)."""
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    city: str = "Meerut"
    lat: float
    lng: float
    radius_km: float = 2.0
    delivery_enabled: bool = False


class ZaayoPoint(SQLModel, table=True):
    """Neutral handover spot (partner chai stall / chemist / hostel gate). Mystery shops drop their sealed bags here,
    customers collect with their QR, so a customer never learns which shop the food came from.
    Stable like areas: never deleted by a demo reset."""
    id: Optional[int] = Field(default=None, primary_key=True)
    area_id: int = Field(index=True)
    phone: str = Field(index=True, unique=True)  # partner login (demo OTP 1234)
    name: str
    address: str
    lat: float
    lng: float
    hours: str = "6 pm – 11:30 pm"
    active: bool = True


class DeliverySlot(SQLModel, table=True):
    """Hostel / PG batch delivery slot. Confirms only when it has at least `min_orders` orders."""
    id: Optional[int] = Field(default=None, primary_key=True)
    area_id: int = Field(index=True)
    name: str  # e.g. "Demo Boys Hostel, Block A"
    address: str
    lat: float
    lng: float
    slot_at: NaiveDatetime  # delivery time
    cutoff_at: NaiveDatetime  # last time to join; checked against min_orders here
    min_orders: int = 5
    status: str = "open"  # open | confirmed | failed


class DeliveryJob(SQLModel, table=True):
    """Partner rider job for one delivery order (simulated by DemoPartnerProvider in the demo)."""
    id: Optional[int] = Field(default=None, primary_key=True)
    order_id: int = Field(index=True, unique=True)
    provider: str = "demo-partner"
    external_ref: str = ""
    rider_name: str = ""
    rider_phone: str = ""
    status: str = "assigned"  # assigned | picked_up | delivered
    updated_at: NaiveDatetime = Field(default_factory=utcnow)


class Bag(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id", index=True)
    title: str
    food_type: str = "veg"
    original_value: int  # ek bag ki asli keemat (₹)
    min_price: int  # isse neeche price kabhi nahi girega
    qty_total: int
    qty_left: int
    pickup_start: NaiveDatetime
    pickup_end: NaiveDatetime
    packed_at: NaiveDatetime  # food safety: zaroori field
    status: str = "live"  # live | sold_out | donated | cancelled
    created_at: NaiveDatetime = Field(default_factory=utcnow)


class Order(SQLModel, table=True):
    __tablename__ = "orders"  # "order" SQL ka reserved word hai
    id: Optional[int] = Field(default=None, primary_key=True)
    bag_id: int = Field(foreign_key="bag.id", index=True)
    customer_phone: str = Field(index=True)
    qty: int
    amount: int
    status: str = "paid"  # paid | picked | refunded
    qr_token: str = Field(index=True, unique=True)
    rating: Optional[int] = None  # 1-5
    on_time: Optional[bool] = None
    created_at: NaiveDatetime = Field(default_factory=utcnow)
    picked_at: Optional[NaiveDatetime] = None
    # Fulfilment. `amount` = total paid = bag_amount + delivery_fee. Commission is on bag_amount only.
    fulfilment: str = "pickup"  # pickup | delivery
    bag_amount: Optional[int] = None  # bag price x qty (None on old rows -> equals amount)
    delivery_fee: int = 0  # paid fully by the customer, passed to the delivery partner
    commission: Optional[int] = None  # Zaayo fee on bag_amount (same for pickup and delivery)
    delivery_address: Optional[str] = None
    slot_id: Optional[int] = None
    slot_fallback: Optional[str] = None  # pickup | refund (if the batch slot does not fill)
    # Mystery shop pickup: collected at a Zaayo Point, never at the shop (the shop stays private)
    point_id: Optional[int] = None
    dropped_at: Optional[NaiveDatetime] = None  # shop handed the sealed bag to the Zaayo Point


class SalesHistory(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id", index=True)
    date: date
    item: str
    made_qty: int
    sold_qty: int
    unit_price: int
    is_festival: bool = False


class NGO(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    lat: float
    lng: float
    type: str = "ngo"  # ngo | animal_feed


class Donation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    bag_id: int = Field(foreign_key="bag.id")
    shop_id: int = Field(foreign_key="shop.id", index=True)
    route: str  # ngo | animal_feed
    ngo_name: str
    qty: int
    value: int
    created_at: NaiveDatetime = Field(default_factory=utcnow)
