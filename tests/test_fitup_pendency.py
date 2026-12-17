"""Fit-Up DB still to do, by group (2026-12-14): who is counted, and what the balance is."""
from production.ageing import build_fitup_done_lookup, build_line_history_sizes
from production.ageing import is_material_hold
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


def _joint(spool, joint, icd, fitup=None, rr=None, frun=None, **extra):
    return {"Project Code": "P", "Drawing No": "D", "Spool No": spool, "Joint No": joint, "Icd Size": icd,
            "Weld FitUp Date": fitup, "Welding RR Date": rr, "Welding FRun Date": frun, **extra}


def _sizes(rows):
    return build_line_history_sizes(pd.DataFrame(rows), "Joint No", ["Joint Inch Dia", "Icd Size"],
                                    ["Weld FitUp Date", "Welding RR Date", "Welding FRun Date"])


def test_line_history_balance_counts_only_joints_with_all_three_dates_blank():
    sizes = _sizes([
        _joint("S1", "1", 8, fitup="2026-11-05"),
        _joint("S1", "2", 8, rr="2026-11-06"),        # any one date means the joint is not balance
        _joint("S1", "3", 4, frun="2026-11-06"),
        _joint("S1", "4", 6),
        _joint("S1", "", 6),                          # material row (no joint number) - ignored
        _joint("S1", "4", 6),                         # same joint from a second file - counted once
    ])
    assert sizes[create_composite_key("P", "D", "S1")] == (26.0, 6.0)


def test_joint_inch_dia_column_wins_over_icd_size_row_by_row():
    sizes = _sizes([
        _joint("S1", "1", 8, **{"Joint Inch Dia": 5}),
        _joint("S1", "2", 8, **{"Joint Inch Dia": None}),    # not filled yet - falls back to Icd Size
        _joint("S2", "1", None),                             # no size at all - spool left to the old rule
    ])
    assert sizes == {create_composite_key("P", "D", "S1"): (13.0, 13.0)}


def test_table_uses_line_history_when_the_spool_is_in_it_and_the_old_rule_otherwise():
    in_sheet, done_in_sheet, not_in_sheet = _spool(10, 10), _spool(10, 0), _spool(10, 4)
    in_sheet.lh_sizes, done_in_sheet.lh_sizes = (12.0, 8.0), (10.0, 0.0)
    out = build_fitup_pendency([in_sheet, done_in_sheet, not_in_sheet])["spools"]
    assert [(r["db"], r["done"]) for r in out] == [(12.0, 4.0), (10, 4)]


def test_mna_and_hold_in_the_weekly_sheet_count_as_on_hold():
    assert [is_material_hold(s) for s in ("1. Confirm from Production", "2. MNA Spool", "3. Hold Spool", None, float("nan"))] == [False, True, True, False, False]
    r = _record("sb", "not_started")
    r.inch_dia, r.material_hold = 10, True
    assert build_fitup_pendency([r])["spools"][0]["hold"] is True
