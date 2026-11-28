"""The live domains (and the old Vercel URL) can call the API from a browser."""
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.mark.parametrize("origin", ["https://www.zaayo.food", "https://zaayo.food", "https://zaayo-web.vercel.app"])
def test_cors_allows_zaayo_domains(origin):
    with TestClient(app) as c:
        pre = c.options("/bags/nearby", headers={"Origin": origin, "Access-Control-Request-Method": "GET"})
        assert pre.headers.get("access-control-allow-origin") == origin
        assert c.get("/health", headers={"Origin": origin}).headers.get("access-control-allow-origin") == origin


def test_cors_blocks_unknown_origin():
    with TestClient(app) as c:
        r = c.get("/health", headers={"Origin": "https://evil.example"})
        assert "access-control-allow-origin" not in r.headers
