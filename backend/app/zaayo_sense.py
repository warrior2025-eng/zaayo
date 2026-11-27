"""ZaayoSense: kal kitna kam banana hai?

Har item ke liye:
  predicted  = pichhle 4 same-weekday (bina tyohaar) ka weighted avg (0.4/0.3/0.2/0.1)
               x festival factor (agar kal tyohaar hai)
  recommend  = ceil(predicted x 1.05)   # 5% safety buffer
  reduce_by  = pichhle 7 din ka avg made - recommend
  saving/mo  = (avg made - normal recommend) x unit_price x 30   # normal din ke hisaab se
"""
import io
import math
from datetime import date, timedelta

import pandas as pd

WEIGHTS = [0.4, 0.3, 0.2, 0.1]  # sabse naya hafta sabse important
WEEKDAYS_HI = ["Somvaar", "Mangalvaar", "Budhvaar", "Guruvaar", "Shukravaar", "Shanivaar", "Ravivaar"]
DEFAULT_FESTIVAL_FACTOR = 1.5
REQUIRED_COLUMNS = ["date", "item", "made_qty", "sold_qty", "unit_price"]


def weighted_avg(values: list[float]) -> float:
    """values: sabse naya pehle. 4 se kam ho to weights normalise kar do."""
    if not values:
        return 0.0
    w = WEIGHTS[: len(values)]
    return sum(v * wi for v, wi in zip(values, w)) / sum(w)


def load_csv(text: str) -> pd.DataFrame:
    df = pd.read_csv(io.StringIO(text))
    df.columns = [c.strip().lower() for c in df.columns]
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"CSV me ye columns nahi mile: {', '.join(missing)}")
    if "is_festival" not in df.columns:  # optional column
        df["is_festival"] = False
    return df


def _to_bool(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.lower().isin(["1", "true", "yes", "haan", "y"])


def recommend(df: pd.DataFrame, festival_tomorrow: bool = False, target_date: date | None = None) -> dict:
    if df.empty:
        raise ValueError("Data khaali hai")
    df = df.copy()
    df["date"] = pd.to_datetime(df["date"]).dt.date
    df["is_festival"] = _to_bool(df["is_festival"])
    for col in ["made_qty", "sold_qty", "unit_price"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    last_date = max(df["date"])
    target = target_date or (last_date + timedelta(days=1))
    weekday = target.weekday()
    weekday_name = WEEKDAYS_HI[weekday]

    items = []
    for item, g in df.groupby("item"):
        g = g.sort_values("date")
        normal = g[~g["is_festival"]]
        fest = g[g["is_festival"]]

        # 1) same weekday, tyohaar wale din chhod ke, sabse naye 4
        same_day = normal[normal["date"].apply(lambda d: d.weekday() == weekday) & (normal["date"] < target)]
        recent = same_day.sort_values("date", ascending=False).head(4)
        sold_values = [float(x) for x in recent["sold_qty"].tolist()]
        base = weighted_avg(sold_values) if sold_values else float(normal["sold_qty"].mean() or 0)

        # 2) festival factor = tyohaar pe avg bikri / normal avg bikri
        if len(fest) and normal["sold_qty"].mean() > 0:
            factor = float(fest["sold_qty"].mean() / normal["sold_qty"].mean())
            factor = min(max(factor, 1.0), 3.0)
        else:
            factor = DEFAULT_FESTIVAL_FACTOR
        predicted = base * (factor if festival_tomorrow else 1.0)

        # 3) recommendation (round(...,6) float ki choti galti hatane ke liye)
        rec = math.ceil(round(predicted * 1.05, 6))

        last7 = g[g["date"] >= last_date - timedelta(days=6)]
        avg_made = float(last7["made_qty"].mean()) if len(last7) else 0.0
        reduce_by = int(round(avg_made - rec))
        unit_price = int(g["unit_price"].iloc[-1])
        # Mahine ki bachat normal (bina tyohaar) dino se: tyohaar sirf kal ka number badhata hai
        normal_rec = math.ceil(round(base * 1.05, 6))
        monthly_saving = max(int(round(avg_made - normal_rec)), 0) * unit_price * 30

        n = len(sold_values)
        reason = (
            f"Pichhle {n} {weekday_name} avg {round(base)} bike, aap {round(avg_made)} bana rahe ho"
            + (f", kal tyohaar hai (x{factor:.1f})" if festival_tomorrow else "")
            + f" → kal {rec} banao"
        )
        if reduce_by < 0:
            reason += " (thoda zyada banao, demand badh rahi hai)"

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
        "weekday": weekday_name,
        "festival": festival_tomorrow,
        "items": items,
        "total_monthly_saving": sum(i["monthly_saving"] for i in items),
    }
