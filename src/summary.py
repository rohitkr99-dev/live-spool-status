"""
summary.py
---------------------------------------------------------
Summary Engine for the Live Spool Status & Ageing System.

Responsibilities
----------------
Turns the final per-spool dataframe (the output of Reader -> Merge ->
Business Rules -> Ageing) into the JSON files the dashboard reads.

Per the Master Specification's Rule 2 and Rule 3, the dashboard never
calculates anything and only reads JSON - every number the dashboard
displays must already exist in one of these files. This module does
not introduce new *stage/ageing* business rules; the two derived
fields it does add (Delay, Last Activity) are plain reporting
aggregates, not new fabrication-workflow logic.

Produces (config/settings.json -> output_files):
    master_spools.json       - one record per spool
    dashboard_summary.json   - top-level KPIs + stage distribution
    project_summary.json     - per-project rollup
    weekly_summary.json      - per-week rollup
    group_summary.json       - per-group rollup
    stage_ageing_summary.json - per-project, per-stage dwell time
                                 (average + bucketed distribution)
    fitup_summary.json       - fit-up progress by week
    welding_summary.json     - welding progress by week
    exceptions.json          - data-quality anomalies for review

validation_report.json is NOT produced here - it is the Validator's
own output and is written directly by the pipeline orchestrator.

Two fields are not defined anywhere in the Master Specification's
business rules sections, despite being listed as Master Spool Dataset
fields / dashboard KPIs. This module defines them as follows:

    Planning Variance
        How far a spool's actual fabrication start drifted from its
        planned start, in days. Computed as (Reference Date -
        Planned Start), where Reference Date is the earliest
        available of, in order:

            1. First Activity Date (earliest of First Fit-Up /
               First Welding - see business_rules.py)
            2. PDQC date
            3. Today (if fabrication hasn't visibly started yet,
               this shows how far behind plan the spool already is)

        Only computed for spools that have a Planned Start date -
        None otherwise, since there is nothing to compare against.
        Positive = behind plan, negative = ahead of plan.

    Planning Variance (dashboard KPI)
        Average Planning Variance across every spool where it could
        be computed (i.e. every spool with a Planned Start date).

    Completion Date (not a business rule - a reporting convenience)
        The Packing date, i.e. when the spool was actually packed.
        Blank/None if the spool has not been packed yet. Packing is
        the Master Specification's completion field (see
        business_rules.py / config/business_rules.json ->
        completed.completion_field), so this is simply that date
        surfaced under a friendlier name for the dashboard.

    Last Activity (not a business rule - a reporting convenience)
        The most recent date among all filled stage date fields for
        a spool - i.e. "the last thing that actually happened".
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime

import pandas as pd

import line_history_ageing
from config_loader import load_business_rules, load_settings, load_stages
from constants import (
    ACTUAL_START_DATE,
    COMPLETED_FLAG,
    COMPLETION_DATE,
    COMPOSITE_KEY,
    CURRENT_STAGE,
    DRAWING_NO,
    FIRST_ACTIVITY_DATE,
    GROUP,
    LAST_ACTIVITY_DATE,
    LINE_HISTORY_STAGE,
    MATERIAL_HOLD_STATUS,
    INITIAL_WEEK_PLANNED,
    NEXT_STAGE,
    PACKING,
    PDQC,
    PLANNED_FLAG,
    PLANNED_START,
    PLANNING_VARIANCE,
    PROJECT_CODE,
    PROJECT_NAME,
    REMARKS,
    SPOOL_NO,
    STAGE_AGE,
    STAGE_AGE_EXCL_HOLD,
    STATUS_MESSAGE,
    TOTAL_AGE,
    TOTAL_AGE_EXCL_HOLD,
    TOTAL_JOINTS,
    WEEK,
)
from logger import logger
from rework_pdqc_rule import (
    CURRENTLY_ON_HOLD,
    REWORK_HOLD_EXCEPTION,
    REWORK_LATEST_STATUS,
    REWORK_STALE_STATUS_EXCEPTION,
)
from utils import (
    dataframe_to_json_records,
    fiscal_week_info,
    is_empty,
    parse_date,
    to_json_safe,
    today,
    working_day_variance,
)

UNASSIGNED = "Unassigned"

# Fabrication Line card (2026-09-21, per the person): spools sitting
# at the first configured stage (Fit-Up) whose planned "Week" is
# after the current fiscal week (widened 2026-09-25 from "exactly next
# week" - the person plans several weeks ahead) aren't overdue -
# they're on schedule and just haven't started yet. The key keeps its
# old name; the card's displayed wording is in config.js ->
# stageDisplayLabel. Split out of that stage's count into their own
# card, positioned between "Production Order Not Released" and
# "Fit-Up" in website/js/config.js -> SPOOL_STATUS_CONFIG.stageOrder
# (that array, not this dict's key order, decides what the fabline
# actually renders and where). See generate_dashboard_summary().
PLANNED_NEXT_WEEK_LABEL = "Spools Planned in Next Week"
# Loose spools (no joints and no Inch Dia - the Production page's own rule, production/classify.py) have nothing to fit up or weld, so they are
# counted on their own until PDQC (2026-12-01, per the person).
LOOSE_LABEL = "Loose (awaiting PDQC)"

# Age buckets for the ageing-distribution style summaries - mirrors
# website/js/config.js -> SPOOL_STATUS_CONFIG.ageingBuckets exactly
# (same boundaries and labels), so the two stay visually consistent.
AGEING_BUCKETS: list[tuple[int, "int | None", str]] = [
    (0, 7, "0\u20137d"),
    (8, 14, "8\u201314d"),
    (15, 30, "15\u201330d"),
    (31, 60, "31\u201360d"),
    (61, None, "60d+"),
]


def _ageing_bucket(days: float) -> str:
    """Which AGEING_BUCKETS bracket a day count falls into."""

    for low, high, label in AGEING_BUCKETS:
        if days >= low and (high is None or days <= high):
            return label

    return AGEING_BUCKETS[-1][2]


@dataclass
class Stage:
    """
    A single milestone in the fabrication workflow,
    as defined in config/stages.json.
    """

    sequence: int
    name: str
    date_field: str
    display_name: str


def _week_sort_key(week_label: str):
    """
    Sort "Week 1", "Week 2", ... "Week 14" numerically instead of
    alphabetically (which would put "Week 14" before "Week 2").
    Unassigned always sorts last.
    """

    if week_label == UNASSIGNED:
        return (1, 0, week_label)

    match = re.search(r"\d+", str(week_label))

    if match:
        return (0, int(match.group()), week_label)

    return (0, float("inf"), week_label)


class SummaryEngine:
    """
    Aggregates the final per-spool dataframe into dashboard-ready
    JSON structures.
    """

    def __init__(self) -> None:

        stages_config = load_stages()
        self.settings = load_settings()
        rules_config = load_business_rules()

        self.stages: list[Stage] = sorted(
            (Stage(**stage) for stage in stages_config["stages"]),
            key=lambda stage: stage.sequence,
        )

        self.stage_date_fields: list[str] = [
            stage.date_field for stage in self.stages
        ]

        self.stage_display_order: list[str] = [
            stage.display_name for stage in self.stages
        ]

        self.not_released_label: str = (
            rules_config["prod_order_release"]["not_released_label"]
        )
        self.prod_order_release_field: str = (
            rules_config["prod_order_release"]["field"]
        )

        # Needed for the Fit-Up/Welding/PDQC Line-History-aware age
        # calculations in generate_stage_ageing_summary() - see
        # line_history_ageing.py.
        self.planned_start_field: str = (
            rules_config["planned_spool"]["age_start_field"]
        )
        ageing_config = rules_config["ageing"]
        self.total_age_anchor_fields: list[str] = (
            ageing_config["total_age_anchor_fields"]
        )
        self.total_age_anchor_fallback_fields: list[str] = (
            ageing_config["total_age_anchor_fallback_fields"]
        )
        self.negative_age_value: int = ageing_config["negative_age_value"]

        logger.info("Summary Engine initialised.")

    # -----------------------------------------------------
    # Enrichment (reporting-only derived fields)
    # -----------------------------------------------------

    def determine_planning_variance(self, row: pd.Series):
        """
        Planning Variance = Reference Date - Planned Start, in days.

        Reference Date is the earliest available of:
            1. First Activity Date (First Fit-Up / First Welding)
            2. PDQC date
            3. Today

        None if there is no Planned Start date to compare against.
        Positive = behind plan, negative = ahead of plan.
        """

        planned_start = parse_date(row.get(PLANNED_START))

        if planned_start is None:
            return None

        reference_date = parse_date(row.get(FIRST_ACTIVITY_DATE))

        if reference_date is None:
            reference_date = parse_date(row.get(PDQC))

        if reference_date is None:
            reference_date = today()

        return working_day_variance(planned_start, reference_date)

    # -----------------------------------------------------

    def determine_completion_date(self, row: pd.Series):
        """
        Completion Date = the Packing date (the Master
        Specification's completion field). None/blank if the spool
        hasn't been packed yet.
        """

        return parse_date(row.get(PACKING))

    # -----------------------------------------------------

    def determine_last_activity(self, row: pd.Series):
        """
        The most recent date among all filled stage date fields.
        """

        dates = [
            parse_date(row.get(field))
            for field in self.stage_date_fields
        ]

        dates = [candidate for candidate in dates if candidate is not None]

        if not dates:
            return None

        return max(dates)

    # -----------------------------------------------------

    def enrich(self, dataframe: pd.DataFrame) -> pd.DataFrame:
        """
        Add Planning Variance, Completion Date and Last Activity to
        the dataframe. These are reporting aggregates, not
        fabrication-workflow business rules - see module docstring.
        """

        dataframe = dataframe.copy()

        dataframe[PLANNING_VARIANCE] = dataframe.apply(
            self.determine_planning_variance,
            axis=1,
        )
        dataframe[COMPLETION_DATE] = dataframe.apply(
            self.determine_completion_date,
            axis=1,
        )
        dataframe[LAST_ACTIVITY_DATE] = dataframe.apply(
            self.determine_last_activity,
            axis=1,
        )

        return dataframe

    # -----------------------------------------------------
    # master_spools.json
    # -----------------------------------------------------

    def generate_master_spools(self, dataframe: pd.DataFrame) -> list[dict]:
        """
        One curated record per spool, matching the Master Spool
        Dataset field list (Master Spec section 9).
        """

        columns = (
            [COMPOSITE_KEY, PROJECT_CODE, PROJECT_NAME, DRAWING_NO, SPOOL_NO,
             WEEK, GROUP, PLANNED_START, ACTUAL_START_DATE, COMPLETION_DATE,
             TOTAL_JOINTS]
            + self.stage_date_fields
            + [FIRST_ACTIVITY_DATE, LAST_ACTIVITY_DATE,
               CURRENT_STAGE, NEXT_STAGE, STAGE_AGE, TOTAL_AGE,
               COMPLETED_FLAG, PLANNED_FLAG, PLANNING_VARIANCE,
               STATUS_MESSAGE, REMARKS]
        )

        # Material may already be present under its canonical name.
        if "Material" in dataframe.columns:
            columns.insert(11, "Material")

        # Newly-tracked per-spool fields: only added if the source
        # workbook actually provided them, so this stays safe to run
        # against older data without these columns. Total Wt. sits
        # between Inch Dia and Surface Area Out.
        for optional_field in (
            "Prod Order Release", "Inch Dia", "Total Wt.", "Surface Area Out",
            "Material Handover",
            "Line History Stage", MATERIAL_HOLD_STATUS,
            TOTAL_AGE_EXCL_HOLD, STAGE_AGE_EXCL_HOLD,
            # the week a spool was first planned for; "Week" moves on when material or a customer hold delays it
            INITIAL_WEEK_PLANNED,
        ):
            if optional_field in dataframe.columns:
                columns.append(optional_field)

        return dataframe_to_json_records(dataframe, columns)

    # -----------------------------------------------------
    # dashboard_summary.json
    # -----------------------------------------------------

    def _loose_mask(self, dataframe: pd.DataFrame) -> pd.Series:
        """Zero (or blank) Total Joints AND zero (or blank) Inch Dia."""

        if TOTAL_JOINTS not in dataframe.columns or "Inch Dia" not in dataframe.columns:
            return pd.Series(False, index=dataframe.index)
        joints = pd.to_numeric(dataframe[TOTAL_JOINTS], errors="coerce").fillna(0)
        inch_dia = pd.to_numeric(dataframe["Inch Dia"], errors="coerce").fillna(0)
        return (joints == 0) & (inch_dia == 0)

    def _stages_up_to_pdqc(self) -> list[str]:
        names = []
        for stage in self.stages:
            names.append(stage.display_name)
            if stage.name == "PDQC":
                return names
        return []

    def _fabline_block(self, dataframe: pd.DataFrame):
        """
        The Fabrication Line numbers for one set of spools: the per-stage
        distribution (holds excluded, "planned in future weeks" split out)
        and the Holds & Reworks strip. Split out of
        generate_dashboard_summary() (2026-10-16) so the same logic can run
        once for every spool and once per project - the Projects page's
        project filter shows a project's own line instead of re-deriving
        it in the browser (which has no hold flag to work from).

        Returns (current_stage_distribution, rework_quantum, on_hold_mask).
        """

        # Given by the person (2026-08-21): "The hold spools should
        # not be visible as backlog at any stage" - excluded from
        # the per-stage distribution entirely (same principle as
        # src/production/backlog.py's exclusion), shown instead on
        # their own dedicated chart (hold_by_project_stage below).
        on_hold_mask = (
            dataframe[CURRENTLY_ON_HOLD]
            if CURRENTLY_ON_HOLD in dataframe.columns
            else pd.Series(False, index=dataframe.index)
        )
        stage_counts = (
            dataframe.loc[~on_hold_mask, CURRENT_STAGE]
            .value_counts()
            .to_dict()
        )

        # Split "Spools Planned in Next Week" out of the first
        # stage's (Fit-Up) count - see PLANNED_NEXT_WEEK_LABEL above.
        # Only the fabline's OWN distribution is reshaped here; the
        # underlying Current Stage value on each spool is untouched,
        # so every other KPI/chart that reads it (average age,
        # hold-by-project-stage, group/project summaries, the
        # Production dashboard) still sees these spools as "Fit-Up",
        # exactly as before.
        first_stage_name = self.stages[0].display_name if self.stages else None
        planned_next_week_count = 0
        planned_next_week_mask = pd.Series(False, index=dataframe.index)
        if first_stage_name and first_stage_name in stage_counts:
            # Widened 2026-09-25, per the person: every spool whose
            # planned Week is AFTER the current fiscal week counts
            # (not just next week) - they may plan 3-4+ weeks ahead.
            current_week_number = fiscal_week_info(today())["week_number"]
            week_values = (
                dataframe[WEEK] if WEEK in dataframe.columns
                else pd.Series(None, index=dataframe.index)
            )
            planned_week_numbers = pd.to_numeric(
                week_values.astype("string").str.extract(r"(\d+)")[0],
                errors="coerce",
            )
            # 2026-10-02, per the person: spools whose Planned Start
            # came only from the SIOP Planned Spools fallback have no
            # "Week" (that column is filled from the Weekly Production
            # Planning workbook alone), so 175 Week-29 spools were
            # invisible to this card. Use the fiscal week of their
            # Planned Start instead when Week is blank.
            if PLANNED_START in dataframe.columns:
                no_week = planned_week_numbers.isna()
                start_dates = pd.to_datetime(
                    dataframe.loc[no_week, PLANNED_START], errors="coerce"
                )
                planned_week_numbers.loc[no_week] = [
                    fiscal_week_info(d.date())["week_number"]
                    if pd.notna(d) else float("nan")
                    for d in start_dates
                ]
            planned_next_week_mask = (
                ~on_hold_mask
                & (dataframe[CURRENT_STAGE] == first_stage_name)
                & (planned_week_numbers > current_week_number)
            )
            planned_next_week_count = int(planned_next_week_mask.sum())
            stage_counts[first_stage_name] -= planned_next_week_count

        # Loose spools waiting for PDQC leave the Fit-Up / Welding / PDQC counts for their own card. Those planned for a later week stay under
        # "planned in future weeks".
        loose_mask = (
            ~on_hold_mask
            # no week and no planned start gives <NA> above, which means "not planned later"
            & ~planned_next_week_mask.fillna(False).astype(bool)
            & self._loose_mask(dataframe)
            & dataframe[CURRENT_STAGE].isin(self._stages_up_to_pdqc())
        )
        for stage_name, count in dataframe.loc[loose_mask, CURRENT_STAGE].value_counts().items():
            stage_counts[stage_name] -= int(count)

        ordered_stage_names = self.stage_display_order + [
            name for name in stage_counts
            if name not in self.stage_display_order
        ]
        current_stage_distribution = {
            name: int(stage_counts.get(name, 0))
            for name in ordered_stage_names
        }
        current_stage_distribution[PLANNED_NEXT_WEEK_LABEL] = planned_next_week_count
        current_stage_distribution[LOOSE_LABEL] = int(loose_mask.sum())

        # "Holds & Reworks" reconciliation strip (2026-08-20, per the
        # person's earlier request - this got sidetracked into the
        # Rework/Hold rule work and was never actually built until
        # now): counts of spools the Rework Data workbook currently
        # shows as Rework or Hold this run, per
        # REWORK_LATEST_STATUS (set by
        # src/rework_pdqc_rule.py -> apply_rework_pdqc_rule(), which
        # already ran on this dataframe by the time it reaches here).
        # Lets the Fabrication Line's PDQC-stuck count be visually
        # reconciled against the QA/QC workbook's own numbers, rather
        # than the two looking unrelated at a glance.
        rework_quantum = {"rework": 0, "hold": 0}
        if REWORK_LATEST_STATUS in dataframe.columns:
            status_counts = dataframe[REWORK_LATEST_STATUS].value_counts()
            rework_quantum = {
                "rework": int(status_counts.get("Rework", 0)),
                "hold": int(status_counts.get("Hold", 0)),
            }

        return current_stage_distribution, rework_quantum, on_hold_mask

    def _kpis(self, dataframe: pd.DataFrame) -> dict:
        """
        The KPI-card figures for one set of spools. Split out of
        generate_dashboard_summary() (2026-10-16) so the same numbers can be
        published per project for the Projects page's project filter.
        """

        total_spools = len(dataframe)
        planned = int(dataframe[PLANNED_FLAG].sum())
        completed = int(dataframe[COMPLETED_FLAG].sum())

        # Average Age and Oldest Spool exclude spools whose
        # Production Order hasn't even been released yet (Current
        # Stage == "Production Order Not Released"). Those spools
        # have no anchor date at all yet, so Total Age is always 0
        # for them - including them here would drag the average down
        # and understate how old the spools actually in progress
        # really are. Every OTHER KPI/breakdown below still covers
        # every spool, released or not.
        ageable = dataframe[
            dataframe[CURRENT_STAGE] != self.not_released_label
        ]

        average_total_age = (
            round(ageable[TOTAL_AGE].mean(), 1) if len(ageable) else 0
        )

        # Oldest Spool (2026-11-16): the oldest spool still IN THE PROCESS -
        # some work has started on it and it is not packed yet. A packed
        # spool's Total Age is just the time it took, so counting it kept the
        # card on a finished job; and loose items that exist only on paper
        # (e.g. "JACKSCREW &PLUG": released, but no fit-up / welding / painting
        # date at all) have no real work to age. The oldest spool INCLUDING
        # packed ones is kept as a second figure for the same card
        # ("oldest_spool_overall"); it never counts no-work spools either.
        def has_value(series: pd.Series) -> pd.Series:
            return series.map(lambda value: not is_empty(value)).astype(bool)

        started = pd.Series(False, index=ageable.index, dtype=bool)
        for field in self.stage_date_fields:
            if field in ageable.columns:
                started = started | has_value(ageable[field])
        if LINE_HISTORY_STAGE in ageable.columns:
            started = started | has_value(ageable[LINE_HISTORY_STAGE])
        packed = ageable[COMPLETED_FLAG].fillna(False).astype(bool)

        def oldest_of(rows: pd.DataFrame) -> dict | None:
            ages = rows[TOTAL_AGE].dropna()
            if ages.empty:
                return None
            row = rows.loc[ages.idxmax()]
            return {
                "composite_key": to_json_safe(row.get(COMPOSITE_KEY)),
                "project_code": to_json_safe(row.get(PROJECT_CODE)),
                "project_name": to_json_safe(row.get(PROJECT_NAME)),
                "drawing_no": to_json_safe(row.get(DRAWING_NO)),
                "spool_no": to_json_safe(row.get(SPOOL_NO)),
                "total_age": to_json_safe(row.get(TOTAL_AGE)),
                "current_stage": to_json_safe(row.get(CURRENT_STAGE)),
            }

        oldest_spool = oldest_of(ageable[started & ~packed])
        oldest_spool_overall = oldest_of(ageable[started | packed])

        variances = dataframe[PLANNING_VARIANCE].dropna()
        planning_variance_days = (
            round(variances.mean(), 1) if len(variances) else None
        )

        return {
            "total_spools": total_spools,
            "planned": planned,
            "unplanned": total_spools - planned,
            "completed": completed,
            "average_total_age_days": average_total_age,
            "oldest_spool": oldest_spool,
            "oldest_spool_overall": oldest_spool_overall,
            "planning_variance_days": planning_variance_days,
        }

    def generate_dashboard_summary(self, dataframe: pd.DataFrame) -> dict:

        kpis = self._kpis(dataframe)

        current_stage_distribution, rework_quantum, on_hold_mask = (
            self._fabline_block(dataframe)
        )

        # The same two blocks per project, keyed by Project Code, for the
        # Projects page's global project filter (2026-10-16).
        by_project: dict[str, dict] = {}
        if PROJECT_CODE in dataframe.columns:
            for project_code, project_df in dataframe.groupby(PROJECT_CODE):
                if is_empty(project_code):
                    continue
                project_distribution, project_quantum, _ = self._fabline_block(project_df)
                by_project[str(project_code)] = {
                    "current_stage_distribution": project_distribution,
                    "rework_quantum": project_quantum,
                    "kpis": self._kpis(project_df),
                }

        # "Currently on Hold, by Project and stage" (2026-08-21, per
        # the person: "insert a separate chart for only Hold spools,
        # where we can show Project wise stage wise current Hold
        # quantity") - the population excluded from
        # current_stage_distribution above, broken down instead of
        # collapsed into rework_quantum's single "hold" total.
        hold_by_project_stage: dict[str, dict[str, int]] = {}
        if on_hold_mask.any():
            held_rows = dataframe.loc[on_hold_mask, [PROJECT_NAME, CURRENT_STAGE]]
            for project_name, stage_name in zip(
                held_rows[PROJECT_NAME], held_rows[CURRENT_STAGE]
            ):
                project_label = str(project_name) if not is_empty(project_name) else "(Unknown Project)"
                stage_label = str(stage_name) if not is_empty(stage_name) else "(Stage Unknown)"
                hold_by_project_stage.setdefault(project_label, {})
                hold_by_project_stage[project_label][stage_label] = (
                    hold_by_project_stage[project_label].get(stage_label, 0) + 1
                )

        # "Hold & MNA data project wise" (2026-08-26, per the person:
        # "add 1 chart in Projects page below S-curve chart showing
        # this Hold & MNA data project wise") - from the Weekly
        # Production Planning workbook's Material/Hold Status column
        # (src/merge.py -> apply_material_hold_status()), a SEPARATE
        # signal from the Rework Data workbook's Hold status above -
        # a spool can be flagged here without ever being in the
        # Rework workbook at all. Every project with at least one
        # Hold or MNA spool is included, even ones with zero of the
        # other category (the chart renders a 0-height segment for
        # whichever's missing).
        material_hold_by_project: dict[str, dict[str, int]] = {}
        if MATERIAL_HOLD_STATUS in dataframe.columns:
            flagged_mask = dataframe[MATERIAL_HOLD_STATUS].notna()
            if flagged_mask.any():
                flagged_rows = dataframe.loc[flagged_mask, [PROJECT_NAME, MATERIAL_HOLD_STATUS]]
                for project_name, status in zip(
                    flagged_rows[PROJECT_NAME], flagged_rows[MATERIAL_HOLD_STATUS]
                ):
                    project_label = str(project_name) if not is_empty(project_name) else "(Unknown Project)"
                    material_hold_by_project.setdefault(project_label, {"Hold": 0, "MNA": 0})
                    material_hold_by_project[project_label][status] = (
                        material_hold_by_project[project_label].get(status, 0) + 1
                    )

        return {
            "generated_at": datetime.now().isoformat(),
            "kpis": kpis,
            "current_stage_distribution": current_stage_distribution,
            "rework_quantum": rework_quantum,
            "hold_by_project_stage": hold_by_project_stage,
            "material_hold_by_project": material_hold_by_project,
            "by_project": by_project,
        }

    # -----------------------------------------------------
    # Grouped summaries (project / weekly)
    # -----------------------------------------------------

    def _group_summary(
        self,
        dataframe: pd.DataFrame,
        group_field: str,
    ) -> list[dict]:
        """
        Shared rollup logic for project_summary.json and
        weekly_summary.json: total / planned / unplanned / completed
        / average age / current-stage breakdown, per group value.
        """

        working = dataframe.copy()
        working[group_field] = (
            working[group_field].fillna(UNASSIGNED)
        )
        if working[group_field].dtype == object:
            working[group_field] = working[group_field].replace(
                "", UNASSIGNED,
            )

        records = []

        for group_value, group_df in working.groupby(group_field):

            total = len(group_df)
            planned = int(group_df[PLANNED_FLAG].sum())
            completed = int(group_df[COMPLETED_FLAG].sum())

            stage_counts = (
                group_df[CURRENT_STAGE].value_counts().to_dict()
            )
            ordered_stage_names = self.stage_display_order + [
                name for name in stage_counts
                if name not in self.stage_display_order
            ]
            current_stage_breakdown = {
                name: int(stage_counts.get(name, 0))
                for name in ordered_stage_names
                if stage_counts.get(name, 0) > 0
            }

            records.append({
                group_field: group_value,
                "total_spools": total,
                "planned": planned,
                "unplanned": total - planned,
                "completed": completed,
                "average_total_age_days": (
                    round(group_df[TOTAL_AGE].mean(), 1)
                    if total else 0
                ),
                "current_stage_breakdown": current_stage_breakdown,
            })

        return records

    # -----------------------------------------------------

    def generate_project_summary(self, dataframe: pd.DataFrame) -> list[dict]:

        records = self._group_summary(dataframe, PROJECT_CODE)

        # Project Name is 1:1 with Project Code in the source data;
        # attach it here rather than folding it into the shared
        # _group_summary() helper, since Week/Group rollups have no
        # equivalent "name" field.
        project_names = {}
        if PROJECT_NAME in dataframe.columns:
            name_lookup = (
                dataframe[[PROJECT_CODE, PROJECT_NAME]]
                .dropna(subset=[PROJECT_CODE])
                .drop_duplicates(subset=[PROJECT_CODE])
            )
            project_names = dict(
                zip(name_lookup[PROJECT_CODE], name_lookup[PROJECT_NAME])
            )

        for record in records:
            record[PROJECT_NAME] = to_json_safe(
                project_names.get(record[PROJECT_CODE])
            )

        return sorted(records, key=lambda record: record[PROJECT_CODE])

    # -----------------------------------------------------

    def generate_weekly_summary(self, dataframe: pd.DataFrame) -> list[dict]:

        records = self._group_summary(dataframe, WEEK)

        return sorted(
            records,
            key=lambda record: _week_sort_key(record[WEEK]),
        )

    # -----------------------------------------------------

    def generate_group_summary(self, dataframe: pd.DataFrame) -> list[dict]:
        """
        Rollup by fabrication Group (Master Planning Sheet's
        "Alloted Group" field) - the closest real-data equivalent to
        the Master Spec's "Department Progress" dashboard chart.
        """

        records = self._group_summary(dataframe, GROUP)

        return sorted(records, key=lambda record: str(record[GROUP]))

    # -----------------------------------------------------
    # stage_ageing_summary.json
    # -----------------------------------------------------

    def _stage_dwell_age(
        self,
        row: pd.Series,
        stage_index: int,
    ):
        """
        Raw (possibly negative) day count for a single spool having
        completed one configured stage (Fit-Up through Packing), or
        None if it can't be computed for this spool.

        Fit-Up, Welding, and PDQC use the Line-History-aware
        calculations from line_history_ageing.py, per the Master
        Specification's refinement (given by the person, in their
        own words - see that module's docstring). Every other stage
        uses the plain gap between ITS OWN date and the PREVIOUS
        stage's date - i.e. the time actually spent arriving at
        this stage, not the time spent leaving it for the next one.
        This mirrors exactly how ageing.py's real-time Stage Age is
        defined (Today - previous stage's date), so the historical
        and live numbers can never drift apart on what "time at
        stage X" means.
        """

        stage = self.stages[stage_index]

        if stage.name == "Fit-Up":
            return line_history_ageing.fitup_age(
                row, self.planned_start_field
            )

        if stage.name == "Welding":
            return line_history_ageing.welding_age(row)

        if stage.name == "PDQC":
            return line_history_ageing.pdqc_age(
                row,
                self.total_age_anchor_fields,
                self.total_age_anchor_fallback_fields,
            )

        previous_stage = self.stages[stage_index - 1]
        start = parse_date(row.get(previous_stage.date_field))
        end = parse_date(row.get(stage.date_field))

        return working_day_variance(start, end)

    # -----------------------------------------------------

    def generate_stage_ageing_summary(
        self, dataframe: pd.DataFrame
    ) -> list[dict]:
        """
        How many days spools typically spend AT each stage, per
        project - the gap between the PREVIOUS stage's date and a
        stage's OWN date (i.e. how long it took to arrive at this
        stage, not how long the spool then took to reach the next
        one). This is NOT Stage Age (which only tracks time in the
        spool's CURRENT stage) - it is a historical dwell time,
        computed for every stage transition a spool has actually
        completed, so a fully Dispatched spool contributes its full
        stage-by-stage history, not just its (now zero) Stage Age.

        Fit-Up, Welding, and PDQC use the Line-History-aware
        calculations in line_history_ageing.py instead of the plain
        date gap - see _stage_dwell_age() above and that module's
        docstring for the exact rule.

        Every spool is included regardless of Completed status - a
        finished spool's per-stage dwell time is exactly what this
        answers. A spool IS excluded from every stage's numbers here
        if it has no Prod Order Release date at all - an unreleased
        spool's dates are not meaningful production history yet.

        One record per (Project Code, Stage) with at least one spool
        whose dwell time at that stage could be computed:

            spool_count    - how many spools' transitions this covers
            average_days   - mean dwell time, in days
            bucket_counts  - dwell time of those spools bucketed per
                              AGEING_BUCKETS (0-7d / 8-14d / etc.)

        Dispatch is not included, since - like Fit-Up needing a
        Planned Start anchor instead of a "previous stage" date -
        it would need its own special-cased anchor the person hasn't
        specified; only Fit-Up through Packing (the current 8-stage
        configuration in config/stages.json, minus Dispatch) are
        reported, matching what the dashboard already displays.

        "Partial Fit-Up/Welding" (added 2026-08-10, see config/
        stages.json) is also skipped here: it deliberately shares
        Fit-Up's own date field (it has no distinct arrival date of
        its own - it's a Line-History-only joint-completeness
        snapshot, not a real milestone), so the generic "gap between
        this stage's date and the previous stage's date" formula
        would report a meaningless, always-zero dwell time for every
        spool. It has no Line-History-aware special case either
        (unlike Fit-Up/Welding/PDQC above) - see _stage_dwell_age().

        A transition with a negative gap (a later date earlier than
        the one before it) is a data-entry anomaly - see
        generate_exceptions() - and is clamped to
        config/business_rules.json's ageing.negative_age_value
        (currently 0) rather than skewing the average with a
        negative day count. A spool that hasn't reached a stage at
        all (no date to compute from, on either the Line-History
        path or its fallback) is excluded from that stage's numbers
        rather than counted as 0, since there is nothing to clamp.
        """

        working = dataframe.copy()
        working[PROJECT_CODE] = working[PROJECT_CODE].fillna(UNASSIGNED)

        if (
            self.prod_order_release_field
            and self.prod_order_release_field in working.columns
        ):
            working = working[
                ~working[self.prod_order_release_field].apply(is_empty)
            ]

        records = []
        loose = self._loose_mask(working)

        for index in range(len(self.stages) - 1):

            stage = self.stages[index]

            if (
                index > 0
                and stage.date_field == self.stages[index - 1].date_field
            ):
                # A stage sharing its date field with the one before
                # it (e.g. "Partial Fit-Up/Welding") has no distinct
                # arrival date to measure a dwell time from - see
                # the docstring above.
                continue

            ages = working.apply(
                lambda row, stage_index=index: self._stage_dwell_age(
                    row, stage_index
                ),
                axis=1,
            )

            stage_frame = pd.DataFrame({
                PROJECT_CODE: working[PROJECT_CODE],
                "_days": pd.to_numeric(ages, errors="coerce"),
            })
            stage_frame = stage_frame[stage_frame["_days"].notna()]
            if stage.name in ("Fit-Up", "Welding"):   # loose spools have no fit-up or welding to age
                stage_frame = stage_frame[~loose.loc[stage_frame.index]]
            stage_frame["_days"] = stage_frame["_days"].clip(
                lower=self.negative_age_value
            )

            if stage_frame.empty:
                continue

            for project_code, project_df in stage_frame.groupby(
                PROJECT_CODE
            ):

                bucket_counts = {
                    label: 0 for _, _, label in AGEING_BUCKETS
                }
                for days in project_df["_days"]:
                    bucket_counts[_ageing_bucket(days)] += 1

                records.append({
                    PROJECT_CODE: project_code,
                    "Stage": stage.display_name,
                    "spool_count": int(len(project_df)),
                    "average_days": round(
                        float(project_df["_days"].mean()), 1
                    ),
                    "bucket_counts": bucket_counts,
                })

        stage_rank = {
            stage.display_name: stage.sequence for stage in self.stages
        }

        return sorted(
            records,
            key=lambda record: (
                str(record[PROJECT_CODE]),
                stage_rank.get(record["Stage"], 999),
            ),
        )

    # -----------------------------------------------------
    # fitup_summary.json / welding_summary.json
    # -----------------------------------------------------

    def _activity_progress_summary(
        self,
        dataframe: pd.DataFrame,
        activity_field: str,
    ) -> list[dict]:
        """
        Per-week progress for a single stage field (First Fit-Up or
        First Welding): how many spools scheduled for that week have
        reached this milestone.
        """

        working = dataframe.copy()
        working[WEEK] = working[WEEK].fillna(UNASSIGNED)
        if working[WEEK].dtype == object:
            working[WEEK] = working[WEEK].replace("", UNASSIGNED)

        records = []

        for week_value, week_df in working.groupby(WEEK):

            total = len(week_df)
            done = int(week_df[activity_field].notna().sum())

            records.append({
                WEEK: week_value,
                "total_spools": total,
                "done": done,
                "pending": total - done,
                "completion_pct": (
                    round((done / total) * 100, 1) if total else 0
                ),
            })

        return sorted(records, key=lambda record: _week_sort_key(record[WEEK]))

    # -----------------------------------------------------

    def generate_fitup_summary(self, dataframe: pd.DataFrame) -> list[dict]:

        first_fitup_field = self.stages[0].date_field
        return self._activity_progress_summary(dataframe, first_fitup_field)

    # -----------------------------------------------------

    def generate_welding_summary(self, dataframe: pd.DataFrame) -> list[dict]:

        first_welding_field = self.stages[1].date_field
        return self._activity_progress_summary(dataframe, first_welding_field)

    # -----------------------------------------------------
    # s_curve_summary.json
    # -----------------------------------------------------

    def _weekly_date_counts(self, date_series: pd.Series) -> dict:
        """
        Parse every value in a date column and count how many fall
        into each fiscal week (utils.fiscal_week_info - the same
        Week-1-on-30-March calendar used everywhere else in this
        codebase, e.g. activity_metrics.py). Returns
        {week_start_date: count}, blank/unparseable values skipped.
        """

        counts: dict = {}

        for value in date_series:

            parsed = parse_date(value)

            if parsed is None:
                continue

            week_start = fiscal_week_info(parsed)["week_start"]
            counts[week_start] = counts.get(week_start, 0) + 1

        return counts

    # -----------------------------------------------------

    def _s_curve_for_dataframe(self, dataframe: pd.DataFrame) -> dict:
        """
        Cumulative Planned vs. Actual progress over time ("S-Curve")
        for one dataframe slice, as a percentage of that slice's own
        scope (every spool in it - e.g. every spool in ONE project,
        when called per-project).

        Planned progress for a week = spools whose Planned Start
        falls in that fiscal week, accumulated week over week.

        Actual progress for a week = spools actually Completed
        (Packing date - see COMPLETION_DATE, added by enrich()) in
        that same week, accumulated week over week. The actual line
        stops at the current fiscal week - there's no "actual" for a
        week that hasn't happened yet, so cumulative_actual_pct is
        null for every later week (the planned line keeps going, as
        the forward schedule).
        """

        total_scope = len(dataframe)

        empty_result = {
            "total_scope": total_scope,
            "points": [],
            "cumulative_planned_pct_to_date": None,
            "cumulative_actual_pct_to_date": None,
            "schedule_variance_pct": None,
        }

        if total_scope == 0:
            return empty_result

        planned_counts = self._weekly_date_counts(
            dataframe[PLANNED_START]
        )
        actual_counts = self._weekly_date_counts(
            dataframe[COMPLETION_DATE]
        )

        all_weeks = sorted(set(planned_counts) | set(actual_counts))

        if not all_weeks:
            return empty_result

        current_week_start = fiscal_week_info(today())["week_start"]

        points = []
        cumulative_planned = 0
        cumulative_actual = 0
        planned_pct_to_date = None
        actual_pct_to_date = None

        for week_start in all_weeks:

            cumulative_planned += planned_counts.get(week_start, 0)
            planned_pct = round(
                (cumulative_planned / total_scope) * 100, 1
            )

            actual_pct = None
            if week_start <= current_week_start:
                cumulative_actual += actual_counts.get(week_start, 0)
                actual_pct = round(
                    (cumulative_actual / total_scope) * 100, 1
                )
                actual_pct_to_date = actual_pct
                planned_pct_to_date = planned_pct

            points.append({
                "fiscal_week_label": fiscal_week_info(week_start)["week_label"],
                "week_start": to_json_safe(week_start),
                "week_label": week_start.strftime("%d %b %y"),
                "planned_count": planned_counts.get(week_start, 0),
                "actual_count": (
                    actual_counts.get(week_start, 0)
                    if week_start <= current_week_start else 0
                ),
                "cumulative_planned_pct": planned_pct,
                "cumulative_actual_pct": actual_pct,
            })

        schedule_variance_pct = (
            round(actual_pct_to_date - planned_pct_to_date, 1)
            if actual_pct_to_date is not None
            and planned_pct_to_date is not None
            else None
        )

        return {
            "total_scope": total_scope,
            "points": points,
            "cumulative_planned_pct_to_date": planned_pct_to_date,
            "cumulative_actual_pct_to_date": actual_pct_to_date,
            # Actual minus Planned, as of the current week. Negative
            # = behind schedule, positive = ahead of schedule.
            "schedule_variance_pct": schedule_variance_pct,
        }

    # -----------------------------------------------------

    def generate_s_curve_summary(self, dataframe: pd.DataFrame) -> dict:
        """
        S-Curve data for the dashboard's "Project S-Curve" chart -
        an "overall" (every spool) curve plus one curve per Project
        Code, so the dashboard can switch between them by filtering
        already-computed data (Rule 2/3: it never calculates), using
        the same Project selector as the Stage Ageing Summary charts.

        Each curve's percentages are relative to ITS OWN spool count
        (e.g. a single project's curve reaches 100% once every spool
        IN THAT PROJECT is done - not relative to the whole dataset),
        so a small project's curve still reads meaningfully once
        selected.

        This is a reporting aggregate, not a new fabrication-workflow
        business rule (see module docstring) - it re-buckets two
        fields (Planned Start, Packing/Completion Date) the Business
        Rule and Ageing Engines already produced, the same way
        fitup_summary/welding_summary re-bucket existing fields by
        week.
        """

        overall = self._s_curve_for_dataframe(dataframe)

        by_project: dict[str, dict] = {}

        if PROJECT_CODE in dataframe.columns:
            for project_code, project_df in dataframe.groupby(PROJECT_CODE):
                by_project[str(project_code)] = (
                    self._s_curve_for_dataframe(project_df)
                )

        return {
            "as_of": to_json_safe(today()),
            "overall": overall,
            "projects": by_project,
        }

    # -----------------------------------------------------
    # exceptions.json
    # -----------------------------------------------------

    def _out_of_order_stages(self, row: pd.Series) -> list[str]:
        """
        Stages that are filled in even though an EARLIER stage
        (Current Stage) is still blank - a data-quality anomaly
        worth a human look, not something the Business Rule Engine
        should silently paper over.
        """

        current_stage_name = row.get(CURRENT_STAGE)

        try:
            current_index = self.stage_display_order.index(
                current_stage_name
            )
        except ValueError:
            return []

        out_of_order = []

        for stage in self.stages[current_index + 1:]:
            if parse_date(row.get(stage.date_field)) is not None:
                out_of_order.append(stage.display_name)

        return out_of_order

    def _reversed_stage_pairs(self, row: pd.Series) -> list[str]:
        """
        2026-08-20: a DIFFERENT anomaly from _out_of_order_stages()
        above - that one only catches a LATER stage being filled
        while an EARLIER one is still blank. It says nothing about
        two stages that are BOTH filled but land in the wrong
        chronological order relative to each other (e.g. RFP dated
        earlier than PDQC for the same spool) - those sail through
        completely undetected, because by the time both are filled,
        Current Stage has already moved past both and
        _out_of_order_stages() has nothing left to flag.

        Added after the person reported "Stage-wise Ageing by
        Category" showing a HIGHER average actual day-count for PDQC
        than for RFP in some categories - structurally backwards,
        since RFP requires PDQC first. Verified this couldn't be
        caused by the Rework PDQC/RFP rule itself (src/rework_pdqc_
        rule.py always sets RFP >= PDQC for any spool it touches) -
        this check exists to surface the real, underlying data-entry
        inconsistency (or a business scenario nobody's told the
        pipeline about yet) instead of guessing at it.

        Walks every CONSECUTIVE pair of stages in the ordered stage
        list; if both dates are present and the later stage's date
        is strictly earlier than the earlier stage's date, that pair
        is flagged. Returns each flagged pair as
        "<earlier stage> ({date}) -> <later stage> ({date})".
        """

        reversed_pairs = []

        for earlier, later in zip(self.stages, self.stages[1:]):
            earlier_date = parse_date(row.get(earlier.date_field))
            later_date = parse_date(row.get(later.date_field))

            if earlier_date is None or later_date is None:
                continue

            if later_date < earlier_date:
                reversed_pairs.append(
                    f"{earlier.display_name} ({earlier_date}) -> "
                    f"{later.display_name} ({later_date})"
                )

        return reversed_pairs

    # -----------------------------------------------------

    def generate_exceptions(self, dataframe: pd.DataFrame) -> list[dict]:

        exceptions = []

        for _, row in dataframe.iterrows():

            out_of_order = self._out_of_order_stages(row)

            if out_of_order:
                exceptions.append({
                    "composite_key": to_json_safe(row.get(COMPOSITE_KEY)),
                    "project_code": to_json_safe(row.get(PROJECT_CODE)),
                    "project_name": to_json_safe(row.get(PROJECT_NAME)),
                    "drawing_no": to_json_safe(row.get(DRAWING_NO)),
                    "spool_no": to_json_safe(row.get(SPOOL_NO)),
                    "current_stage": to_json_safe(row.get(CURRENT_STAGE)),
                    "type": "out_of_order_stage_dates",
                    "detail": (
                        f"Current Stage is '{row.get(CURRENT_STAGE)}' "
                        "but later stage(s) already have dates: "
                        + ", ".join(out_of_order)
                    ),
                    "affected_stages": out_of_order,
                })

            reversed_pairs = self._reversed_stage_pairs(row)

            if reversed_pairs:
                exceptions.append({
                    "composite_key": to_json_safe(row.get(COMPOSITE_KEY)),
                    "project_code": to_json_safe(row.get(PROJECT_CODE)),
                    "project_name": to_json_safe(row.get(PROJECT_NAME)),
                    "drawing_no": to_json_safe(row.get(DRAWING_NO)),
                    "spool_no": to_json_safe(row.get(SPOOL_NO)),
                    "current_stage": to_json_safe(row.get(CURRENT_STAGE)),
                    "type": "reversed_stage_dates",
                    "detail": (
                        "A later stage is dated BEFORE an earlier "
                        "one, which shouldn't be possible: "
                        + "; ".join(reversed_pairs)
                    ),
                    "affected_stages": reversed_pairs,
                })

            # ABSOLUTE RULE #2 (docs/absolute-rules.md, 2026-08-19):
            # a spool the Rework Data workbook shows re-entering
            # Hold after a previous resolution - ambiguous, per the
            # person ("I don't think this situation should come...
            # I will see and make changes in the actual file
            # manually and reupload it"). See
            # src/rework_pdqc_rule.py -> apply_rework_pdqc_rule().
            if bool(row.get(REWORK_HOLD_EXCEPTION)):
                exceptions.append({
                    "composite_key": to_json_safe(row.get(COMPOSITE_KEY)),
                    "project_code": to_json_safe(row.get(PROJECT_CODE)),
                    "project_name": to_json_safe(row.get(PROJECT_NAME)),
                    "drawing_no": to_json_safe(row.get(DRAWING_NO)),
                    "spool_no": to_json_safe(row.get(SPOOL_NO)),
                    "current_stage": to_json_safe(row.get(CURRENT_STAGE)),
                    "type": "rework_hold_ambiguous",
                    "detail": (
                        "This spool had an open Hold period that "
                        "jumped straight to a Rework status in the "
                        "Rework Data workbook, with no Accept event "
                        "in between - the Hold ledger can't tell "
                        "whether the Hold should count as resolved. "
                        "Please review and fix the Rework Data "
                        "workbook, then re-upload."
                    ),
                    "affected_stages": [],
                })

            # ABSOLUTE RULE #1 (docs/absolute-rules.md, 2026-08-20):
            # a spool whose latest Rework Data status is Rework, but
            # which already has a PDI Clearance or Packed date on
            # record - per the person: "if the spool has already
            # been PDI cleared, that means its rework has already
            # been cleared". PDQC/RFP were deliberately NOT blanked
            # for this spool; flagged here so the person can correct
            # the stale entry in the Rework Data workbook itself.
            if bool(row.get(REWORK_STALE_STATUS_EXCEPTION)):
                exceptions.append({
                    "composite_key": to_json_safe(row.get(COMPOSITE_KEY)),
                    "project_code": to_json_safe(row.get(PROJECT_CODE)),
                    "project_name": to_json_safe(row.get(PROJECT_NAME)),
                    "drawing_no": to_json_safe(row.get(DRAWING_NO)),
                    "spool_no": to_json_safe(row.get(SPOOL_NO)),
                    "current_stage": to_json_safe(row.get(CURRENT_STAGE)),
                    "type": "rework_status_stale",
                    "detail": (
                        "The Rework Data workbook shows this spool as "
                        "Rework, but it already has a PDI Clearance "
                        "or Packed date - likely a stale entry. PDQC/"
                        "RFP were left untouched rather than blanked. "
                        "Please review and correct the Rework Data "
                        "workbook, then re-upload."
                    ),
                    "affected_stages": [],
                })

        return exceptions

    # -----------------------------------------------------
    # Orchestration
    # -----------------------------------------------------

    def generate_all(self, dataframe: pd.DataFrame) -> dict[str, object]:
        """
        Run every summary and return a dict keyed the same way as
        config/settings.json -> output_files, ready to be written to
        disk by write_json_files() or a pipeline orchestrator.
        """

        logger.info("Summary Engine started.")

        enriched = self.enrich(dataframe)

        outputs = {
            "master_spools": self.generate_master_spools(enriched),
            "dashboard_summary": self.generate_dashboard_summary(enriched),
            "project_summary": self.generate_project_summary(enriched),
            "weekly_summary": self.generate_weekly_summary(enriched),
            "group_summary": self.generate_group_summary(enriched),
            "stage_ageing_summary": self.generate_stage_ageing_summary(
                enriched
            ),
            "fitup_summary": self.generate_fitup_summary(enriched),
            "welding_summary": self.generate_welding_summary(enriched),
            "s_curve_summary": self.generate_s_curve_summary(enriched),
            "exceptions": self.generate_exceptions(enriched),
        }

        logger.info("Summary Engine completed.")

        return outputs

    # -----------------------------------------------------

    def write_json_files(self, dataframe: pd.DataFrame) -> list[str]:
        """
        Generate every summary and write each one to the configured
        processed folder (config/settings.json -> paths.processed_folder
        / output_files). Returns the list of file paths written.
        """

        import json
        from pathlib import Path

        outputs = self.generate_all(dataframe)

        processed_folder = Path(
            self.settings["paths"]["processed_folder"]
        )
        processed_folder.mkdir(parents=True, exist_ok=True)

        output_files = self.settings["output_files"]

        written = []

        for key, data in outputs.items():

            filename = output_files.get(key)

            if filename is None:
                logger.warning(
                    f"No output filename configured for '{key}'; skipping."
                )
                continue

            filepath = processed_folder / filename

            with filepath.open("w", encoding="utf-8") as file:
                json.dump(data, file, indent=2, default=str)

            logger.info(f"Wrote {filepath}")

            written.append(str(filepath))

        return written
