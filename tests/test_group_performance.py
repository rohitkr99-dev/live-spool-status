"""Group performance (2026-12-14): which spools are counted, what finish week and DB done they carry, and the weekly output."""
from datetime import timedelta

import pandas as pd

from production.summary import build_group_output, build_group_performance, build_kpis
from test_loose_spools import _record
from utils import create_composite_key, week_number_to_start_date


def _spool(group="DP1", inch=10, fu=4, wd=2, initial="Week 36", week="Week 38", status="in_progress", category="sb", started=True, finish=None):
    r = _record(category, status)
    r.inch_dia, r.fitup_done_db, r.weld_done_db, r.group, r.initial_week, r.week_planned = inch, fu, wd, group, initial, week
    r.work_started = started
    r.stage_dates = {"welding_finish": finish}
    return r


def test_only_grouped_non_loose_spools_are_listed_and_the_rest_are_counted():
    out = build_group_performance([_spool(), _spool(group=""), _spool(category="loose")], [])
    assert len(out["spools"]) == 1 and out["not_planned"] == 1


def test_not_planned_counts_only_unfinished_spools_and_siop_spools_are_counted():
    siop = _spool(group="DP5")
    siop.plan_source = "siop"
    out = build_group_performance([siop, _spool(group=""), _spool(group="", status="finished_frun")], [])
    assert (len(out["spools"]), out["not_planned"], out["from_siop"]) == (1, 1, 1)


def test_status_finish_week_and_capped_done():
    week5 = week_number_to_start_date(5)
    rows = build_group_performance([
        _spool(inch=10, fu=12, wd=30, status="finished_frun", finish=week5 + timedelta(days=2)),   # finished in week 5, done is capped at 10
        _spool(status="not_started", started=False),
        _spool(status="finished_frun", finish=week_number_to_start_date(1) - timedelta(days=20)),  # finished before this fiscal year
    ], [])["spools"]
    assert (rows[0]["st"], rows[0]["fw"], rows[0]["fu"], rows[0]["wd"]) == (2, 5, 10, 10)
    assert (rows[1]["st"], rows[1]["fw"]) == (0, None)
    assert (rows[2]["st"], rows[2]["fw"]) == (2, 0)
    assert rows[0]["iw"] == 36 and rows[0]["w"] == 38


def test_weekly_output_is_credited_to_the_current_group_and_skips_cancelled_and_old_dates():
    day = week_number_to_start_date(7) + timedelta(days=1)
    record = _spool(group="DP3")
    record.composite_key = create_composite_key("P", "D", "S1")
    joint = lambda spool, inch, cancelled="No", when=day: {
        "Project Code": "P", "Drawing No": "D", "Spool No": spool, "Inch Dia": inch, "Cancelled": cancelled, "Activity Date": when}
    fitup = pd.DataFrame([joint("S1", 3.0), joint("S1", 2.0), joint("S1", 9.0, "Yes"), joint("S1", 5.0, when=week_number_to_start_date(1) - timedelta(days=9)), joint("S9", 1.5)])
    welding = pd.DataFrame([joint("S1", 4.0)])
    out = build_group_output(fitup, welding, "Activity Date", [record])
    assert {(o["g"], o["wk"]): (o["fu"], o["wd"]) for o in out} == {("DP3", 7): (5.0, 4.0), ("", 7): (1.5, 0.0)}


def test_cards_leave_out_spools_that_are_not_planned_yet():
    planned, unplanned = _spool(status="not_started", started=False), _spool(status="in_progress", started=True)
    unplanned.not_planned = True
    kpis = build_kpis([planned, unplanned])
    assert (kpis["welding_not_started"], kpis["welding_in_progress"], kpis["welding_not_planned"]) == (1, 0, 1)


def test_welding_finished_counts_as_done_and_balance_follows_the_fitup_balance_rule():
    finished = _spool(inch=10, fu=4, wd=2, status="finished_frun", finish=week_number_to_start_date(5))
    finished.lh_sizes = (12.0, 3.0)          # open joints left in Line History do not count once welding is finished
    partly = _spool(inch=10, fu=4, wd=2)
    partly.lh_sizes = (16.0, 12.0)           # Line History balance can be more than Inch Dia
    rows = build_group_performance([finished, partly], [])["spools"]
    assert [(r["fu"], r["fb"], r["wd"]) for r in rows] == [(10, 0, 10), (0, 12, 2)]
