"""Time helpers. DB me UTC (naive) rakhte hain, dikhate waqt India time (IST)."""
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))


def utcnow() -> datetime:
    """Abhi ka UTC time, bina tzinfo (DB ke liye)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(dt: datetime | None) -> str | None:
    """API response ke liye: '2026-11-28T15:30:00Z' (Z = UTC)."""
    if dt is None:
        return None
    return dt.replace(microsecond=0).isoformat() + "Z"


def to_ist(dt_utc: datetime) -> datetime:
    return dt_utc.replace(tzinfo=timezone.utc).astimezone(IST)


def ist_today(now_utc: datetime | None = None) -> date:
    return to_ist(now_utc or utcnow()).date()


def ist_to_utc(dt_ist_naive: datetime) -> datetime:
    """IST wala naive time -> UTC naive."""
    return dt_ist_naive.replace(tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def parse_client_time(value: str) -> datetime:
    """Frontend se aaya ISO string -> UTC naive. Bina timezone ho to IST maan lo."""
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST)
    return dt.astimezone(timezone.utc).replace(tzinfo=None)
