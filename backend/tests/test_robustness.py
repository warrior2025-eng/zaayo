"""A demo reset on another server instance must not break Trust Score updates (no StaleDataError / 500)."""
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.db import engine
from app.main import app
from app.models import Shop
from app.trust import refresh_trust


def test_refresh_trust_survives_deleted_shop():
    with TestClient(app) as c:
        c.post("/demo/reset")
    with Session(engine) as a:
        shop = a.exec(select(Shop)).first()
        a.get(Shop, shop.id)  # loaded in session A
        with Session(engine) as b:  # "another instance" deletes demo data meanwhile
            from app.seed import delete_demo_data

            delete_demo_data(b)
        refresh_trust(a)  # must not raise
    with TestClient(app) as c:
        c.post("/demo/reset")
        assert c.get("/bags/nearby").json()["count"] > 0


def test_demo_refills_itself_when_every_bag_is_over():
    """At night all demo bags end and get donated; the next check must bring fresh bags (never an empty city)."""
    from datetime import timedelta

    from app.main import _auto_donate_job
    from app.models import Bag
    from app.timeutil import utcnow

    with TestClient(app) as c:
        c.post("/demo/reset")
        with Session(engine) as s:
            for b in s.exec(select(Bag).where(Bag.status == "live")).all():
                b.pickup_end = utcnow() - timedelta(minutes=5)
                b.pickup_start = b.pickup_end - timedelta(hours=2)
                s.add(b)
            s.commit()
        _auto_donate_job()
        assert c.get("/bags/nearby").json()["count"] > 0
