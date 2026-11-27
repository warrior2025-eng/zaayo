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
