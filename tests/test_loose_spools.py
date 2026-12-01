"""Loose spools (no joints, no Inch Dia) are counted on their own, not as fit-up or welding work (2026-12-01)."""
from datetime import timedelta

from production.ageing import SpoolRecord
from production.summary import build_kpis
from summary import LOOSE_LABEL
from utils import today
from test_summary import engine, sample_dataframe  # noqa: F401  (pytest fixtures)


def _record(category, status, started=False, **dates):
    return SpoolRecord(
        work_started=started,
        composite_key="k", project_code="P", project_name="P", drawing_no="D", spool_no="S", category_key=category,
        planned_start=dates.pop("planned_start", None), planned_start_source=None, stage_dates=dates, welding_status=status,
        target_days={}, material="CS", spool_size=0, inch_dia=0, quantity=1, weight=0, surface_area=0, week="",
    )


def test_welding_kpis_leave_loose_spools_out():
    kpis = build_kpis([
        _record("loose", "not_started"),
        _record("loose", "in_progress", planned_start=today() + timedelta(days=21)),
        _record("loose", "finished_via_pdqc_fallback", pdqc=today()),
        _record("loose", "finished_frun", pdqc=today(), packed=today()),
        _record("sb", "not_started"),
        _record("sb", "in_progress", started=True),
    ])

    assert (kpis["welding_not_started"], kpis["welding_in_progress"]) == (1, 1)
    assert [kpis[k] for k in ("loose_total", "loose_awaiting_pdqc", "loose_planned_later", "loose_painting_to_packing", "loose_packed")] == [4, 1, 1, 1, 1]


def test_fabrication_line_counts_loose_spools_on_their_own(engine, sample_dataframe):
    enriched = engine.enrich(sample_dataframe)
    before = engine.generate_dashboard_summary(enriched)["current_stage_distribution"]
    loose = enriched.copy()
    loose["Total Joints"] = 0
    loose["Inch Dia"] = 0
    after = engine.generate_dashboard_summary(loose)["current_stage_distribution"]

    assert before[LOOSE_LABEL] == 0
    assert after["Fit-Up"] == 0 and after.get("Welding", 0) == 0 and after.get("PDQC", 0) == 0
    assert sum(after.values()) == sum(before.values())
