"""Dynamic price: pickup window ko 3 barabar hisson me baanto.

Window 1 -> 30% off, Window 2 -> 50% off, Window 3 -> 70% off.
Price kabhi bhi min_price se neeche nahi jaayega.
"""
from datetime import datetime, timedelta

DISCOUNTS = [30, 50, 70]


def _round(x: float) -> int:
    # Normal rounding (Python ka round() banker's rounding karta hai)
    return int(x + 0.5)


def price_for_discount(original_value: int, min_price: int, discount: int) -> int:
    return max(min_price, _round(original_value * (100 - discount) / 100))


def price_info(original_value: int, min_price: int, start: datetime, end: datetime, now: datetime) -> dict:
    total = (end - start).total_seconds()
    window = total / 3 if total > 0 else 0

    if total <= 0 or now >= end:
        idx = 2  # window khatam -> sabse bada discount
    elif now < start:
        idx = 0  # pickup abhi shuru nahi hua -> pehla discount
    else:
        idx = min(int((now - start).total_seconds() // window), 2)

    price = price_for_discount(original_value, min_price, DISCOUNTS[idx])

    next_drop_at = None
    next_price = None
    if idx < 2 and window > 0:
        candidate = price_for_discount(original_value, min_price, DISCOUNTS[idx + 1])
        if candidate < price:  # agar min_price pe atak gaya to agla drop nahi hai
            next_price = candidate
            next_drop_at = start + timedelta(seconds=window * (idx + 1))

    return {
        "window": idx,  # 0, 1, 2
        "discount_pct": DISCOUNTS[idx],
        # min_price lagne ke baad asli % off kitna hai
        "effective_off": _round((1 - price / original_value) * 100) if original_value else 0,
        "current_price": price,
        "at_min_price": price == min_price,
        "next_drop_at": next_drop_at,
        "next_price": next_price,
    }
