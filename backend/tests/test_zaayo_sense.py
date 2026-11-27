import math
from datetime import date, timedelta

import pandas as pd

from app.zaayo_sense import recommend, weighted_avg

TARGET = date(2026, 12, 1)  # Tuesday (Mangalvaar)


def make_df(festival_sold=None):
    """4 pichhle Mangalvaar: sold 50, 40, 30, 20 (naya pehle). Har din made = 60."""
    rows = []
    for k, sold in enumerate([50, 40, 30, 20]):
        d = TARGET - timedelta(days=7 * (k + 1))
        rows.append({"date": d, "item": "samosa", "made_qty": 60, "sold_qty": sold, "unit_price": 15, "is_festival": False})
    # kuch aur din (doosre weekdays) taaki last-7-days avg made = 60 rahe
    for k in range(1, 7):
        d = TARGET - timedelta(days=k)
        rows.append({"date": d, "item": "samosa", "made_qty": 60, "sold_qty": 35, "unit_price": 15, "is_festival": False})
    if festival_sold:
        rows.append({"date": TARGET - timedelta(days=10), "item": "samosa", "made_qty": 60,
                     "sold_qty": festival_sold, "unit_price": 15, "is_festival": True})
    return pd.DataFrame(rows)


def test_weighted_avg():
    assert math.isclose(weighted_avg([50, 40, 30, 20]), 40.0)
    assert math.isclose(weighted_avg([10, 20]), (0.4 * 10 + 0.3 * 20) / 0.7)


def test_recommendation_math():
    r = recommend(make_df(), festival_tomorrow=False, target_date=TARGET)
    it = r["items"][0]
    assert r["weekday"] == "Tuesday" and r["weekday_index"] == 1
    assert it["same_weekday_avg"] == 40.0
    assert it["recommend"] == 42  # ceil(40 * 1.05)
    assert it["avg_made_7d"] == 60.0
    assert it["reduce_by"] == 18
    assert it["monthly_saving"] == 18 * 15 * 30
    assert it["weeks_used"] == 4
    assert "Last 4 Tuesdays: avg 40 sold, you make 60 → make 42 tomorrow" in it["reason"]


def test_festival_factor_applied():
    r = recommend(make_df(festival_sold=60), festival_tomorrow=True, target_date=TARGET)
    it = r["items"][0]
    assert it["festival_factor"] > 1.0
    assert it["recommend"] == math.ceil(round(40 * it["festival_factor"] * 1.05, 6)) or it["recommend"] > 42


def test_festival_does_not_zero_monthly_saving():
    normal = recommend(make_df(festival_sold=60), festival_tomorrow=False, target_date=TARGET)["items"][0]
    fest = recommend(make_df(festival_sold=60), festival_tomorrow=True, target_date=TARGET)["items"][0]
    assert fest["recommend"] > normal["recommend"]  # tyohaar pe kal zyada banao
    assert fest["monthly_saving"] == normal["monthly_saving"] > 0  # mahine ki bachat normal dino se


def test_csv_errors_have_codes():
    import pytest
    from app.zaayo_sense import SenseError, load_csv

    with pytest.raises(SenseError) as e:
        load_csv("date,item\n2026-11-01,samosa\n")
    assert e.value.code == "csv_missing_columns" and "made_qty" in e.value.params["columns"]
    with pytest.raises(SenseError) as e:
        recommend(load_csv("date,item,made_qty,sold_qty,unit_price\n"))
    assert e.value.code == "csv_empty"
