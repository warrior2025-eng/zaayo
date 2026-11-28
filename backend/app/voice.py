"""Hindi/Hinglish voice listing parser.

Example: "Aaj 5 bag 99 rupaye 9 baje tak veg"
      -> qty=5, original_value=99, pickup_end=aaj 21:00 IST, food_type=veg

Agar GEMINI_API_KEY hai to pehle Gemini (strict JSON) try hota hai,
nahi to ye rule-based parser (regex + Hindi number words) chalta hai.
Chrome ka hi-IN mic aksar Devanagari me likhta hai, isliye dono support hain.
"""
import re
from datetime import datetime, timedelta

from .gemini import gemini_enabled, gemini_json
from .timeutil import ist_to_utc, iso, to_ist

# ---------- Number words (Hinglish + Devanagari) ----------
NUM_WORDS = {
    "ek": 1, "do": 2, "teen": 3, "tin": 3, "char": 4, "chaar": 4, "paanch": 5, "panch": 5, "paach": 5,
    "chhe": 6, "chhah": 6, "che": 6, "saat": 7, "aath": 8, "aat": 8, "nau": 9,
    "das": 10, "dus": 10, "gyarah": 11, "gyara": 11, "barah": 12, "baarah": 12,
    "pandrah": 15, "bees": 20, "pachees": 25, "pachis": 25, "tees": 30,
    "chalis": 40, "chaalis": 40, "pachaas": 50, "pachas": 50, "sattar": 70, "assi": 80, "nabbe": 90,
    "ninyanave": 99, "ninyanve": 99, "ninyanbe": 99, "sau": 100,
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8,
    "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12, "पंद्रह": 15, "बीस": 20, "पच्चीस": 25, "तीस": 30,
    "चालीस": 40, "पचास": 50, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90, "निन्यानवे": 99, "निन्यानबे": 99,
    "सौ": 100,
    # English
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
    "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20, "thirty": 30, "forty": 40,
    "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90, "hundred": 100,
}
HUNDRED = {"sau", "सौ", "hundred"}
SADHE = {"sadhe", "saadhe", "saade", "sade", "साढ़े", "साढे"}  # "sadhe nau" = 9:30

QTY_WORDS = {"bag", "bags", "baig", "beg", "packet", "packets", "paket", "dabba", "dabbe", "dibba", "dibbe",
             "box", "boxes", "thaila", "thaile", "बैग", "बेग", "पैकेट", "डब्बा", "डब्बे", "डिब्बा", "डिब्बे",
             "थैले", "बॉक्स"}
PRICE_WORDS = {"rupaye", "rupay", "rupaiye", "rupee", "rupees", "rupiya", "rupya", "rs", "₹", "inr",
               "रुपये", "रुपए", "रूपये", "रुपया", "रुपय", "रु"}
BAJE_WORDS = {"baje", "baj", "bje", "बजे", "pm", "am", "o'clock", "oclock"}
SE_WORDS = {"se", "से"}
FROM_WORDS = {"from"}  # English: "from 7 pm to 9 pm" (word comes BEFORE the number)
TIME_PREFIX = FROM_WORDS | {"until", "till", "by", "to"}
MORNING_WORDS = {"subah", "सुबह", "am", "morning"}
NIGHT_WORDS = {"raat", "रात", "midnight"}

FOOD_TYPES = [  # order zaroori hai: nonveg pehle check, warna "veg" match ho jaayega
    ("nonveg", {"nonveg", "chicken", "mutton", "fish", "machli", "नॉनवेज", "नानवेज", "चिकन", "मटन"}),
    ("egg", {"egg", "eggs", "anda", "ande", "अंडा", "अंडे", "एग"}),
    ("jain", {"jain", "जैन"}),
    ("veg", {"veg", "vegetarian", "shakahari", "वेज", "शाकाहारी", "veggie"}),
]

ITEMS = {
    "samosa": "Samosa", "samose": "Samosa", "समोसा": "Samosa", "समोसे": "Samosa",
    "pastry": "Pastry", "पेस्ट्री": "Pastry", "cake": "Cake", "केक": "Cake",
    "mithai": "Mithai", "मिठाई": "Mithai", "bread": "Bread", "ब्रेड": "Bread",
    "rasgulla": "Rasgulla", "रसगुल्ला": "Rasgulla", "patty": "Patty", "पैटी": "Patty",
    "puff": "Puff", "पफ": "Puff", "thali": "Thali", "थाली": "Thali", "biryani": "Biryani",
    "बिरयानी": "Biryani", "roll": "Roll", "रोल": "Roll", "kachori": "Kachori", "कचौरी": "Kachori",
    "namkeen": "Namkeen", "नमकीन": "Namkeen", "sandwich": "Sandwich", "सैंडविच": "Sandwich",
    "sweets": "Sweets", "snacks": "Snacks", "cakes": "Cake", "pastries": "Pastry", "breads": "Bread",
    "rolls": "Roll", "puffs": "Puff", "meal": "Meal", "meals": "Meal",
}

DEV_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def _tokenize(text: str) -> list[str]:
    t = text.lower().translate(DEV_DIGITS)
    t = t.replace("non-veg", "nonveg").replace("non veg", "nonveg").replace("नॉन वेज", "नॉनवेज")
    t = re.sub(r"₹\s*", " ₹ ", t)  # "₹99" -> " ₹ 99"
    t = re.sub(r"(\d)\s*(rs\.?|/-)", r"\1 rs ", t)  # "99rs" -> "99 rs"
    # Devanagari me matras hoti hain (\w unhe nahi pakadta), isliye sirf spaces/punctuation pe todo
    tokens = [x.strip(".") for x in re.split(r"[\s,;:!?।|]+", t)]
    return [x for x in tokens if x]


def _numbers(tokens: list[str]) -> list[dict]:
    """Tokens ko {t: text, n: number} me badlo. 'do sau' -> 200, 'sadhe nau' -> 9.5"""
    out: list[dict] = []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in SADHE and i + 1 < len(tokens):
            nxt = tokens[i + 1]
            base = float(nxt) if nxt.isdigit() else NUM_WORDS.get(nxt)
            if base is not None:
                out.append({"t": nxt, "n": float(base) + 0.5})
                i += 2
                continue
        num = None
        if re.fullmatch(r"\d+(\.\d+)?", tok):
            num = float(tok)
        elif tok in NUM_WORDS:
            num = float(NUM_WORDS[tok])
        if num is not None and num < 10 and i + 1 < len(tokens) and tokens[i + 1] in HUNDRED:
            out.append({"t": tok, "n": num * 100})
            i += 2
            continue
        out.append({"t": tok, "n": num})
        i += 1
    return out


def _hour_to_utc(hour: float, now_utc: datetime, morning: bool, night: bool) -> datetime:
    """'9 baje' -> aaj 21:00 IST (shaam maan ke). Agar time nikal chuka ho to kal."""
    h = float(hour)
    if night and h == 12:
        h = 23 + 59 / 60
    elif not morning and 1 <= h < 12:
        h += 12  # dukaan ka closing shaam/raat me hota hai
    h = min(h, 23 + 59 / 60)
    now_ist = to_ist(now_utc).replace(tzinfo=None)
    dt = now_ist.replace(hour=int(h), minute=int(round((h % 1) * 60)), second=0, microsecond=0)
    if dt <= now_ist:
        dt += timedelta(days=1)
    return ist_to_utc(dt)


def _build_draft(qty, price, start_h, end_h, food_type, title, text, now_utc, morning, night, source):
    missing = []
    if not qty:
        qty = 1
        missing.append("qty")
    if not price:
        missing.append("price")
    now_min = now_utc.replace(second=0, microsecond=0)
    if end_h:
        end = _hour_to_utc(end_h, now_utc, morning, night)
    else:
        end = now_min + timedelta(hours=3)
        missing.append("end_time")
    start = _hour_to_utc(start_h, now_utc, morning, night) if start_h else now_min
    if start >= end:
        start = now_min
    price = int(price) if price else None
    return {
        "title": title or "Surprise Zaayo Bag",
        "qty_total": int(qty),
        "original_value": price,
        "min_price": max(1, int(price * 0.35 + 0.5)) if price else None,
        "food_type": food_type or "veg",
        "pickup_start": iso(start),
        "pickup_end": iso(end),
        "packed_at": iso(now_min),  # default: abhi pack hua (form me badal sakte ho)
        "missing": missing,
        "source": source,
        "heard": text,
    }


def _qty_follows(toks: list[dict], j: int) -> bool:
    """'5 bag' or '4 egg puff bags': a bag-word within the next 3 tokens, with no price/time/number in between."""
    for k in range(j + 1, min(j + 4, len(toks))):
        t = toks[k]
        if t["t"] in QTY_WORDS:
            return True
        if t["n"] is not None or t["t"] in PRICE_WORDS or t["t"] in BAJE_WORDS:
            return False
    return False


def parse_rule(text: str, now_utc: datetime) -> dict:
    tokens = _tokenize(text)
    toks = _numbers(tokens)
    words = set(tokens)

    qty = price = start_h = end_h = None
    for j, tk in enumerate(toks):
        if tk["n"] is None:
            continue
        nxt = toks[j + 1]["t"] if j + 1 < len(toks) else ""
        nxt2 = toks[j + 2]["t"] if j + 2 < len(toks) else ""
        prev = toks[j - 1]["t"] if j > 0 else ""
        if qty is None and _qty_follows(toks, j):
            qty = tk["n"]
        elif (nxt in PRICE_WORDS or prev in PRICE_WORDS) and price is None:
            price = tk["n"]
        elif nxt in BAJE_WORDS or (prev in TIME_PREFIX and tk["n"] <= 24):
            # "9 baje" / "9 pm" / "until 9". "pm" -> 24h now; plain hours get +12 later (shops close in the evening)
            hour = tk["n"] + 12 if nxt == "pm" and tk["n"] < 12 else tk["n"]
            if nxt2 in SE_WORDS or prev in FROM_WORDS:
                start_h = hour
            else:
                end_h = hour

    food_type = None
    for ft, keys in FOOD_TYPES:
        if words & keys:
            food_type = ft
            break

    found = []
    for tok in tokens:
        if tok in ITEMS and ITEMS[tok] not in found:
            found.append(ITEMS[tok])
    title = (" + ".join(found[:2]) + " Bag") if found else None
    if title and food_type == "egg" and "Puff" in found:
        title = "Egg " + title

    return _build_draft(qty, price, start_h, end_h, food_type, title, text, now_utc,
                        bool(words & MORNING_WORDS), bool(words & NIGHT_WORDS), "rule")


GEMINI_PROMPT = """You parse a short Hindi/Hinglish voice note from an Indian food shop owner who is listing
surplus food bags. Return ONLY JSON with keys:
qty (int or null), price (int rupees or null), start_hour (number 0-23.99, 24h, or null),
end_hour (number 0-23.99, 24h, or null; shop closing times like "9 baje" mean 21),
food_type ("veg"|"jain"|"egg"|"nonveg"|null), title (short English item name like "Samosa Bag" or null).
Text: """


def parse_voice(text: str, now_utc: datetime) -> dict:
    rule = parse_rule(text, now_utc)
    if not gemini_enabled():
        return rule
    g = gemini_json(GEMINI_PROMPT + text)
    if not g:
        return rule
    try:
        ft = g.get("food_type") if g.get("food_type") in {"veg", "jain", "egg", "nonveg"} else None
        # Gemini 24h time deta hai, isliye morning=True (shaam wala +12 mat jodo)
        draft = _build_draft(g.get("qty") or None, g.get("price") or None, g.get("start_hour"),
                             g.get("end_hour"), ft, g.get("title"), text, now_utc,
                             morning=True, night=False, source="gemini")
        for k in ["original_value", "min_price", "title"]:  # Gemini ne miss kiya to rule wala value
            if not draft.get(k):
                draft[k] = rule[k]
        if not ft:
            draft["food_type"] = rule["food_type"]
        return draft
    except Exception:
        return rule
