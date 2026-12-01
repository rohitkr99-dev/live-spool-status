"""Fabrication In Progress needs some fit-up or welding recorded; a blank Line History listing is Not Started (2026-12-01)."""
from datetime import timedelta

import pandas as pd

from production.summary import build_kpis
from test_loose_spools import _record
from utils import create_composite_key, today
from welding_finish import build_line_history_lookup


def test_line_history_any_work():
    rows = [("A", None, None), ("A", None, None), ("B", "2026-10-01", None), ("B", None, None), ("C", None, "2026-10-02")]
    df = pd.DataFrame(
        [{"Project Code": "P", "Drawing No": "D", "Spool No": s, "Joint No": "1",
          "Weld FitUp Date": pd.to_datetime(f), "Welding FRun Date": pd.to_datetime(w)}
         for s, f, w in rows]
    )
    lookup = build_line_history_lookup(df, "Joint No", "Welding FRun Date")
    assert [lookup[create_composite_key("P", "D", s)].any_work for s in "ABC"] == [False, True, True]


def test_cards_split_on_recorded_work():
    kpis = build_kpis([
        _record("sb", "in_progress", started=True),
        _record("sb", "not_started", started=True),
        _record("sb", "in_progress"),
        _record("sb", "not_started", planned_start=today() + timedelta(days=21)),
        _record("sb", "finished_frun", started=True),
        _record("loose", "not_started"),
    ])
    assert [kpis[k] for k in ("welding_in_progress", "welding_not_started", "welding_planned_later")] == [2, 2, 1]
