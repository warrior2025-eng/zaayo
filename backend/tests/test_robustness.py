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
