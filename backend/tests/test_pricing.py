from datetime import datetime, timedelta

from app.pricing import price_info

START = datetime(2026, 11, 28, 12, 0)
END = START + timedelta(hours=3)  # har window 1 ghanta


def p(now, orig=100, mn=10):
    return price_info(orig, mn, START, END, now)


def test_window_1_is_30_off():
    r = p(START + timedelta(minutes=10))
    assert r["window"] == 0 and r["current_price"] == 70
    assert r["next_drop_at"] == START + timedelta(hours=1) and r["next_price"] == 50


def test_window_2_is_50_off():
    r = p(START + timedelta(minutes=70))
    assert r["window"] == 1 and r["current_price"] == 50
    assert r["next_drop_at"] == START + timedelta(hours=2)


def test_window_3_is_70_off_and_no_next_drop():
    r = p(START + timedelta(minutes=150))
    assert r["window"] == 2 and r["current_price"] == 30 and r["next_drop_at"] is None


def test_before_start_is_first_window():
    assert p(START - timedelta(minutes=30))["current_price"] == 70


def test_never_below_min_price():
    r = p(START + timedelta(minutes=150), orig=100, mn=45)
    assert r["current_price"] == 45 and r["at_min_price"]


def test_no_next_drop_when_stuck_at_min():
    # 50% off = 50 < min 60 -> agla drop ka matlab nahi
    r = p(START + timedelta(minutes=10), orig=100, mn=70)
    assert r["current_price"] == 70 and r["next_drop_at"] is None
