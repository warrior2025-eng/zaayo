from datetime import datetime, time, timedelta

from app.seed import LIVE_BAGS, demo_anchor, floor_30
from app.timeutil import ist_to_utc, to_ist


def ist(h, m=0):
    """IST wall time on a fixed day -> UTC naive."""
    return ist_to_utc(datetime(2026, 11, 28, h, m))


def windows(now_utc):
    a = demo_anchor(now_utc)
    for *_, so, eo, _pb in LIVE_BAGS:
        yield to_ist(a + timedelta(minutes=so)).replace(tzinfo=None), to_ist(a + timedelta(minutes=eo)).replace(tzinfo=None)


def test_floor_30():
    assert floor_30(datetime(2026, 1, 1, 10, 47, 12)) == datetime(2026, 1, 1, 10, 30)
    assert floor_30(datetime(2026, 1, 1, 10, 12)) == datetime(2026, 1, 1, 10, 0)


def test_daytime_reset_keeps_pickups_live_now():
    now = ist(15, 47)
    assert to_ist(demo_anchor(now)).strftime("%H:%M") == "15:30"
    live_now = [s <= to_ist(now).replace(tzinfo=None) < e for s, e in windows(now)]
    assert sum(live_now) >= 6  # most bags are in their pickup window -> price drops visible


def test_night_reset_uses_evening_7pm():
    for now, day in [(ist(2, 10), 28), (ist(23, 5), 29), (ist(8, 0), 28)]:
        a = to_ist(demo_anchor(now))
        assert (a.day, a.hour, a.minute) == (day, 19, 0)


def test_all_windows_are_clean_and_within_business_hours():
    for h in range(24):
        for mnt in (0, 17, 45):
            for s, e in windows(ist(h, mnt)):
                assert s.minute in (0, 30) and e.minute in (0, 30)
                assert time(8, 0) <= s.time() and (e.time() <= time(23, 30) and e.date() == s.date())


def test_day_old_bag_is_realistic_and_stale():
    from app.seed import previous_evening_window

    for now in [ist(2, 30), ist(15, 0), ist(22, 30)]:
        s, e, p = previous_evening_window(now)
        s_i, e_i = to_ist(s), to_ist(e)
        assert (s_i.hour, e_i.hour) == (19, 22) and e < now
        assert now - p > timedelta(hours=12)  # 12-hour rule -> animal feed
