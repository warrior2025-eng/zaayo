"""ZaayoSense: how much LESS should a shop make tomorrow?

For each item:
  predicted  = weighted avg of sales on the last 4 same weekdays (festival days skipped),
               weights 0.4/0.3/0.2/0.1 (newest first)  x festival factor (if tomorrow is a festival)
  recommend  = ceil(predicted x 1.05)   # 5% safety buffer
  reduce_by  = avg made over the last 7 days - recommend
  saving/mo  = (avg made - normal-day recommend) x unit_price x 30

The API returns structured numbers (weekday_index, weeks_used, ...) so the web app can
write the reason sentence in any language. `reason` is an English fallback.
"""
import io
import math
from datetime import date, timedelta

import pandas as pd

WEIGHTS = [0.4, 0.3, 0.2, 0.1]  # newest week matters most
WEEKDAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
DEFAULT_FESTIVAL_FACTOR = 1.5
REQUIRED_COLUMNS = ["date", "item", "made_qty", "sold_qty", "unit_price"]


class SenseError(ValueError):
    """Error with a code the web app can translate."""

    def __init__(self, code: str, message: str, **params):
        super().__init__(message)
        self.code = code
        self.params = params


def weighted_avg(values: list[float]) -> float:
    """values: newest first. With fewer than 4 values the weights are normalised."""
    if not values:
        return 0.0
    w = WEIGHTS[: len(values)]
    return sum(v * wi for v, wi in zip(values, w)) / sum(w)


def load_csv(text: str) -> pd.DataFrame:
    try:
        df = pd.read_csv(io.StringIO(text))
    except Exception:
        raise SenseError("csv_unreadable", "Could not read the CSV file")
    df.columns = [str(c).strip().lower() for c in df.columns]
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise SenseError("csv_missing_columns", f"CSV is missing columns: {', '.join(missing)}", columns=", ".join(missing))
    if "is_festival" not in df.columns:  # optional column
        df["is_festival"] = False
    return df


def _to_bool(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.lower().isin(["1", "true", "yes", "haan", "y"])


def recommend(df: pd.DataFrame, festival_tomorrow: bool = False, target_date: date | None = None) -> dict:
    if df.empty:
        raise SenseError("csv_empty", "The data is empty")
    df = df.copy()
    try:
        df["date"] = pd.to_datetime(df["date"]).dt.date
    except Exception:
        raise SenseError("csv_unreadable", "Could not read the dates in the CSV")
    df["is_festival"] = _to_bool(df["is_festival"])
    for col in ["made_qty", "sold_qty", "unit_price"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    last_date = max(df["date"])
    target = target_date or (last_date + timedelta(days=1))
    weekday = target.weekday()

    items = []
    for item, g in df.groupby("item"):
        g = g.sort_values("date")
        normal = g[~g["is_festival"]]
        fest = g[g["is_festival"]]

        # 1) same weekday, festival days skipped, newest 4
        same_day = normal[normal["date"].apply(lambda d: d.weekday() == weekday) & (normal["date"] < target)]
        recent = same_day.sort_values("date", ascending=False).head(4)
        sold_values = [float(x) for x in recent["sold_qty"].tolist()]
        base = weighted_avg(sold_values) if sold_values else float(normal["sold_qty"].mean() or 0)

        # 2) festival factor = avg sales on festival days / avg on normal days
        if len(fest) and normal["sold_qty"].mean() > 0:
            factor = float(fest["sold_qty"].mean() / normal["sold_qty"].mean())
            factor = min(max(factor, 1.0), 3.0)
        else:
            factor = DEFAULT_FESTIVAL_FACTOR
        predicted = base * (factor if festival_tomorrow else 1.0)

        # 3) recommendation (round(...,6) removes tiny float errors before ceil)
        rec = math.ceil(round(predicted * 1.05, 6))

        last7 = g[g["date"] >= last_date - timedelta(days=6)]
        avg_made = float(last7["made_qty"].mean()) if len(last7) else 0.0
        reduce_by = int(round(avg_made - rec))
        unit_price = int(g["unit_price"].iloc[-1])
        # Monthly saving uses normal days; a festival only raises tomorrow's number
        normal_rec = math.ceil(round(base * 1.05, 6))
        monthly_saving = max(int(round(avg_made - normal_rec)), 0) * unit_price * 30

        n = len(sold_values)
        reason = (f"Last {n} {WEEKDAYS_EN[weekday]}s: avg {round(base)} sold, you make {round(avg_made)}"
                  + (f", festival x{factor:.1f}" if festival_tomorrow else "") + f" → make {rec} tomorrow")

        items.append({
            "item": item,
            "weeks_used": n,
            "same_weekday_avg": round(base, 1),
            "festival_factor": round(factor, 2),
            "predicted": round(predicted, 1),
            "recommend": rec,
            "avg_made_7d": round(avg_made, 1),
            "reduce_by": reduce_by,
            "unit_price": unit_price,
            "monthly_saving": monthly_saving,
            "reason": reason,
        })

    items.sort(key=lambda x: -x["monthly_saving"])
    return {
        "target_date": target.isoformat(),
        "weekday": WEEKDAYS_EN[weekday],
        "weekday_index": weekday,  # 0 = Monday
        "festival": festival_tomorrow,
        "items": items,
        "total_monthly_saving": sum(i["monthly_saving"] for i in items),
    }
