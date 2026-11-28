from datetime import datetime

import pytest

from app.timeutil import to_ist
from app.voice import parse_rule

NOW = datetime(2026, 11, 28, 4, 30)  # UTC = 10:00 IST


def hhmm(iso_str):
    dt = datetime.fromisoformat(iso_str.replace("Z", ""))
    return to_ist(dt).strftime("%H:%M")


@pytest.mark.parametrize("text, qty, price, end, food, start", [
    ("Aaj 5 bag 99 rupaye 9 baje tak veg", 5, 99, "21:00", "veg", None),
    ("paanch packet pachaas rupaye das baje tak jain", 5, 50, "22:00", "jain", None),
    ("aaj 3 dabba mithai 150 rs 8 baje tak", 3, 150, "20:00", "veg", None),
    ("egg puff ke 4 bag ninyanave rupaye 7 baje se 9 baje tak", 4, 99, "21:00", "egg", "19:00"),
    ("chicken roll do bag sau rupaye sadhe nau baje tak", 2, 100, "21:30", "nonveg", None),
    ("आज 5 बैग 99 रुपये 9 बजे तक वेज", 5, 99, "21:00", "veg", None),
    ("5 bags at 99 rupees until 9 pm, veg", 5, 99, "21:00", "veg", None),
    ("three bags of sweets for 150 rs from 7 pm to 10 pm", 3, 150, "22:00", "veg", "19:00"),
    ("four egg puff bags 80 rupees by 9", 4, 80, "21:00", "egg", None),
])
def test_voice_parser(text, qty, price, end, food, start):
    d = parse_rule(text, NOW)
    assert d["qty_total"] == qty
    assert d["original_value"] == price
    assert hhmm(d["pickup_end"]) == end
    assert d["food_type"] == food
    if start:
        assert hhmm(d["pickup_start"]) == start
    assert d["min_price"] <= d["original_value"]
    assert d["missing"] == []


def test_title_detected():
    assert parse_rule("aaj 3 dabba mithai 150 rs 8 baje tak", NOW)["title"] == "Mithai Bag"
    assert parse_rule("Aaj 5 bag 99 rupaye 9 baje tak", NOW)["title"] == "Surprise Zaayo Bag"


def test_missing_fields_reported():
    d = parse_rule("kuch bag bache hain", NOW)
    assert "price" in d["missing"] and "end_time" in d["missing"]
