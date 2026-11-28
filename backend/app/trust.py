"""Trust Score (0-100) = 70% avg rating + 30% on-time rate. Nayi shop = 80 + 'New' badge."""
from sqlmodel import Session, select

from .models import Bag, Order, Shop

NEW_SHOP_SCORE = 80.0


def compute_trust(ratings: list[int], on_time_flags: list[bool]) -> tuple[float, bool]:
    """Returns (score, is_new)."""
    if not ratings:
        return NEW_SHOP_SCORE, True
    rating_part = (sum(ratings) / len(ratings)) / 5 * 100
    on_time_part = (sum(1 for x in on_time_flags if x) / len(on_time_flags) * 100) if on_time_flags else 100
    return round(0.7 * rating_part + 0.3 * on_time_part, 1), False


def trust_map(session: Session) -> dict[int, dict]:
    """Saari shops ka trust score ek saath (rated orders se)."""
    rows = session.exec(select(Order, Bag).where(Order.bag_id == Bag.id).where(Order.rating.is_not(None))).all()
    per_shop: dict[int, tuple[list, list]] = {}
    for order, bag in rows:
        ratings, flags = per_shop.setdefault(bag.shop_id, ([], []))
        ratings.append(order.rating)
        if order.on_time is not None:
            flags.append(order.on_time)
    out = {}
    for shop in session.exec(select(Shop)).all():
        ratings, flags = per_shop.get(shop.id, ([], []))
        score, is_new = compute_trust(ratings, flags)
        out[shop.id] = {"score": score, "is_new": is_new, "ratings": len(ratings)}
    return out


def refresh_trust(session: Session) -> None:
    """Shop table me cached trust_score update karo.
    Plain UPDATE statements: if a shop was deleted meanwhile (e.g. a demo reset on another server instance),
    the row is simply skipped instead of raising StaleDataError."""
    from sqlalchemy import update

    scores = trust_map(session)
    for shop_id, t in scores.items():
        session.execute(update(Shop).where(Shop.id == shop_id).values(trust_score=t["score"]))
    session.commit()
