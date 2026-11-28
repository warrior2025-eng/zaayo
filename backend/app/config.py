"""Business settings (env overrides allowed, all optional)."""
import os


def _num(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


# Zaayo commission on the BAG price (15-20%). Same for pickup and delivery; delivery is never paid from it.
COMMISSION_RATE = min(max(_num("ZAAYO_COMMISSION_RATE", 0.15), 0.15), 0.20)

# Delivery fee = base + per km (shop -> customer). The customer pays all of it; it goes to the delivery partner.
DELIVERY_BASE_FEE = int(_num("ZAAYO_DELIVERY_BASE_FEE", 20))
DELIVERY_PER_KM = int(_num("ZAAYO_DELIVERY_PER_KM", 8))
DELIVERY_MAX_KM = _num("ZAAYO_DELIVERY_MAX_KM", 8)

# Hostel / PG batch slots confirm only at this many orders.
SLOT_MIN_ORDERS = int(_num("ZAAYO_SLOT_MIN_ORDERS", 5))
SLOT_CUTOFF_MINUTES = int(_num("ZAAYO_SLOT_CUTOFF_MINUTES", 60))  # cut-off = slot time - this

# NOTE: Turn delivery on for an area only once it does ~30-40 orders a day. Below that, batching is too thin
# and per-order delivery costs more than the bag saves. Meerut pilot = pickup only (all areas off by default).

# DEMO only: a demo reset switches delivery on for the hostel area (Garh Road) with its batch slots, so customers
# can try delivery straight away. Real areas still start off. Set ZAAYO_DEMO_DELIVERY_ON=0 for a pickup-only demo.
DEMO_DELIVERY_ON = os.getenv("ZAAYO_DEMO_DELIVERY_ON", "1") != "0"
