"""Fit-Up DB still to do, by group (2026-12-14): who is counted, and what the balance is."""
from production.ageing import build_fitup_done_lookup
from production.summary import build_fitup_pendency
from test_loose_spools import _record
import pandas as pd
from utils import create_composite_key


def _spool(inch, done, group="DP1", initial_week="Week 36", week="Week 37", status="not_started", category="sb", hold=False):
    r = _record(category, status)
    r.inch_dia, r.fitup_done_db, r.group, r.initial_week, r.week_planned, r.currently_on_hold = inch, done, group, initial_week, week, hold
    return r


def test_only_spools_with_balance_in_welding_unfinished_scope_are_listed():
    out = build_fitup_pendency([
        _spool(10, 4),                                    # counted: balance 6
        _spool(10, 10),                                   # fully fitted up - left out
        _spool(10, 0, status="finished_frun"),            # welding finished - left out
        _spool(10, 0, category="loose"),                  # loose spools have no joints - left out
        _spool(10, 3, hold=True),                         # kept, flagged so the page can hide it
    ])["spools"]
    assert [(r["db"], r["done"], r["hold"]) for r in out] == [(10, 4, False), (10, 3, True)]


def test_done_is_capped_and_weeks_become_numbers():
    row = build_fitup_pendency([_spool(10, 12), _spool(10, 2, initial_week="", week="Week 40")])["spools"]
    assert len(row) == 1 and (row[0]["iw"], row[0]["w"], row[0]["g"]) == (None, 40, "DP1")   # the over-fitted spool has no balance


def test_fitup_done_sums_inch_dia_per_spool_and_skips_cancelled():
    df = pd.DataFrame([
        {"Project Code": "P", "Drawing No": "D", "Spool No": "S1", "Inch Dia": 3.0, "Cancelled": "No"},
        {"Project Code": "P", "Drawing No": "D", "Spool No": "S1", "Inch Dia": 2.0, "Cancelled": "-"},
        {"Project Code": "P", "Drawing No": "D", "Spool No": "S1", "Inch Dia": 9.0, "Cancelled": "Yes"},
        {"Project Code": "P", "Drawing No": "D", "Spool No": "S2", "Inch Dia": 1.5, "Cancelled": "No"},
    ])
    lookup = build_fitup_done_lookup(df)
    assert lookup[create_composite_key("P", "D", "S1")] == 5.0 and lookup[create_composite_key("P", "D", "S2")] == 1.5
