"""
CIRCE SQL Builder — converts a CirceExpression to a Spark SQL CTE chain.

build_cohort_sql(expr, cohort_id, cdm_schema, target_schema) -> str
"""

from __future__ import annotations
from typing import Optional
from .models import (
    CirceExpression, Criterion, NumericRange, DateRange,
    CriteriaGroup, DemographicCriteria,
)

# ---------------------------------------------------------------------------
# Domain table map
# field order: (table_name, concept_id_col, start_date_col, end_date_col)
# ---------------------------------------------------------------------------
DOMAIN_MAP = {
    "ConditionOccurrence": (
        "condition_occurrence", "condition_concept_id",
        "condition_start_date", "condition_end_date",
    ),
    "DrugExposure": (
        "drug_exposure", "drug_concept_id",
        "drug_exposure_start_date", "drug_exposure_end_date",
    ),
    "Measurement": (
        "measurement", "measurement_concept_id",
        "measurement_date", None,
    ),
    "Observation": (
        "observation", "observation_concept_id",
        "observation_date", None,
    ),
    "VisitOccurrence": (
        "visit_occurrence", "visit_concept_id",
        "visit_start_date", "visit_end_date",
    ),
    "Death": (
        "death", "cause_concept_id",
        "death_date", None,
    ),
    "ProcedureOccurrence": (
        "procedure_occurrence", "procedure_concept_id",
        "procedure_date", None,
    ),
    "DeviceExposure": (
        "device_exposure", "device_concept_id",
        "device_exposure_start_date", "device_exposure_end_date",
    ),
}


def _op_to_sql(col: str, r: NumericRange) -> str:
    v = r.Value
    op_map = {
        "lt": f"{col} < {v}",
        "lte": f"{col} <= {v}",
        "eq": f"{col} = {v}",
        "gte": f"{col} >= {v}",
        "gt": f"{col} > {v}",
        "bt": f"{col} BETWEEN {v} AND {r.Extent}",
    }
    return op_map.get(r.Op, f"{col} >= {v}")


def _date_op_to_sql(col: str, r: DateRange) -> str:
    v = f"DATE('{r.Value}')"
    ext = f"DATE('{r.Extent}')" if r.Extent else v
    op_map = {
        "lt": f"{col} < {v}",
        "lte": f"{col} <= {v}",
        "eq": f"{col} = {v}",
        "gte": f"{col} >= {v}",
        "gt": f"{col} > {v}",
        "bt": f"{col} BETWEEN {v} AND {ext}",
    }
    return op_map.get(r.Op, f"{col} >= {v}")


def _concept_set_cte(cs_id: int, cs_idx: int, items, cdm: str) -> str:
    """Build a CTE that resolves a concept set to its full set of concept_ids."""
    included = [i for i in items if not i.isExcluded]
    excluded = [i for i in items if i.isExcluded]

    if not included:
        return f"concept_set_{cs_idx} AS (SELECT CAST(NULL AS BIGINT) AS concept_id WHERE 1=0)"

    parts = []
    for item in included:
        cid = item.concept_id
        if item.includeDescendants:
            parts.append(
                f"SELECT descendant_concept_id AS concept_id "
                f"FROM {cdm}.concept_ancestor WHERE ancestor_concept_id = {cid}"
            )
        else:
            parts.append(f"SELECT CAST({cid} AS BIGINT) AS concept_id")

    union_sql = "\nUNION ALL\n".join(parts)

    if excluded:
        excl_ids = ", ".join(str(i.concept_id) for i in excluded)
        excl_descendants = []
        for item in excluded:
            excl_descendants.append(
                f"SELECT descendant_concept_id AS concept_id "
                f"FROM {cdm}.concept_ancestor WHERE ancestor_concept_id = {item.concept_id}"
            )
        excl_union = "\nUNION ALL\n".join(excl_descendants)
        return (
            f"concept_set_{cs_idx} AS (\n"
            f"  SELECT concept_id FROM (\n{union_sql}\n  ) inc\n"
            f"  WHERE concept_id NOT IN (\n{excl_union}\n  )\n"
            f")"
        )

    return f"concept_set_{cs_idx} AS (\n{union_sql}\n)"


def _codeset_join(codeset_id: Optional[int], alias: str, concept_col: str) -> str:
    if codeset_id is None:
        return ""
    return (
        f"  INNER JOIN concept_set_{codeset_id} cs_{codeset_id}\n"
        f"    ON {alias}.{concept_col} = cs_{codeset_id}.concept_id\n"
    )


def _primary_events_cte(domain_name: str, domain_obj, cte_idx: int,
                         cdm: str, first_only: bool = False) -> str:
    table_name, concept_col, start_col, end_col = DOMAIN_MAP[domain_name]
    alias = "t"
    codeset_id = getattr(domain_obj, "CodesetId", None)

    wheres = []

    # Date range filters
    start_date = getattr(domain_obj, "OccurrenceStartDate", None)
    if start_date:
        wheres.append(_date_op_to_sql(f"{alias}.{start_col}", start_date))

    end_date = getattr(domain_obj, "OccurrenceEndDate", None)
    if end_date and end_col:
        wheres.append(_date_op_to_sql(f"{alias}.{end_col}", end_date))

    where_clause = ""
    if wheres:
        where_clause = "  WHERE " + "\n    AND ".join(wheres) + "\n"

    codeset_join = _codeset_join(codeset_id, alias, concept_col)

    select_end = f"{alias}.{end_col}" if end_col else f"{alias}.{start_col}"

    if first_only or getattr(domain_obj, "First", False):
        return (
            f"primary_events_{cte_idx} AS (\n"
            f"  SELECT {alias}.person_id,\n"
            f"    MIN({alias}.{start_col}) AS start_date,\n"
            f"    {select_end} AS end_date\n"
            f"  FROM {cdm}.{table_name} {alias}\n"
            f"{codeset_join}"
            f"{where_clause}"
            f"  GROUP BY {alias}.person_id, {select_end}\n"
            f")"
        )
    else:
        return (
            f"primary_events_{cte_idx} AS (\n"
            f"  SELECT {alias}.person_id,\n"
            f"    {alias}.{start_col} AS start_date,\n"
            f"    {select_end} AS end_date\n"
            f"  FROM {cdm}.{table_name} {alias}\n"
            f"{codeset_join}"
            f"{where_clause}"
            f")"
        )


def _qualified_events_cte(primary_limit: str, obs_window_prior: int, obs_window_post: int,
                            cdm: str, n_primary: int) -> str:
    union_parts = [f"SELECT * FROM primary_events_{i}" for i in range(n_primary)]
    union_sql = "\nUNION ALL\n".join(union_parts)

    all_events = f"all_events AS (\n{union_sql}\n)"

    # Observation window filter
    obs_filter = ""
    if obs_window_prior > 0 or obs_window_post > 0:
        obs_filter = (
            f"  INNER JOIN {cdm}.observation_period op\n"
            f"    ON ae.person_id = op.person_id\n"
            f"    AND DATE_ADD(ae.start_date, -{obs_window_prior}) >= op.observation_period_start_date\n"
            f"    AND DATE_ADD(ae.start_date, {obs_window_post}) <= op.observation_period_end_date\n"
        )

    if primary_limit == "First":
        qualified = (
            f"qualified_events AS (\n"
            f"  SELECT ae.person_id,\n"
            f"    MIN(ae.start_date) AS start_date,\n"
            f"    FIRST_VALUE(ae.end_date) OVER (PARTITION BY ae.person_id ORDER BY ae.start_date) AS end_date\n"
            f"  FROM all_events ae\n"
            f"{obs_filter}"
            f"  GROUP BY ae.person_id, ae.end_date\n"
            f")"
        )
    elif primary_limit == "Last":
        qualified = (
            f"qualified_events AS (\n"
            f"  SELECT ae.person_id,\n"
            f"    MAX(ae.start_date) AS start_date,\n"
            f"    LAST_VALUE(ae.end_date) OVER (PARTITION BY ae.person_id ORDER BY ae.start_date) AS end_date\n"
            f"  FROM all_events ae\n"
            f"{obs_filter}"
            f"  GROUP BY ae.person_id, ae.end_date\n"
            f")"
        )
    else:  # All
        qualified = (
            f"qualified_events AS (\n"
            f"  SELECT ae.person_id, ae.start_date, ae.end_date\n"
            f"  FROM all_events ae\n"
            f"{obs_filter}"
            f")"
        )

    return all_events, qualified


def _criterion_to_where(criterion: Criterion, cdm: str) -> Optional[str]:
    """Convert a correlated criterion to a subquery predicate."""
    domain_name = criterion.domain()
    if not domain_name:
        return None

    domain_obj = getattr(criterion, domain_name)
    table_name, concept_col, start_col, _ = DOMAIN_MAP[domain_name]
    codeset_id = getattr(domain_obj, "CodesetId", None)

    wheres = ["t2.person_id = qe.person_id"]
    if codeset_id is not None:
        wheres.append(f"t2.{concept_col} IN (SELECT concept_id FROM concept_set_{codeset_id})")

    start_date = getattr(domain_obj, "OccurrenceStartDate", None)
    if start_date:
        wheres.append(_date_op_to_sql(f"t2.{start_col}", start_date))

    where_str = " AND ".join(wheres)
    return f"EXISTS (SELECT 1 FROM {cdm}.{table_name} t2 WHERE {where_str})"


def _demographic_to_where(demo: DemographicCriteria, cdm: str) -> Optional[str]:
    parts = []
    if demo.Age:
        parts.append(
            f"(YEAR(qe.start_date) - p.year_of_birth) {_op_to_sql('', demo.Age).split(' ', 1)[1]}"
        )
        # cleaner:
        age_col = "YEAR(qe.start_date) - p.year_of_birth"
        parts[-1] = _op_to_sql(age_col, demo.Age)
    if demo.Gender:
        gender_list = ", ".join(str(g) for g in demo.Gender)
        parts.append(f"p.gender_concept_id IN ({gender_list})")
    if not parts:
        return None
    return " AND ".join(parts)


def _inclusion_rule_cte(rule_idx: int, rule, cdm: str) -> str:
    """Build an inclusion CTE that returns qualifying person_ids."""
    group = rule.expression
    predicates = []
    has_demographic = bool(group.DemographicCriteriaList)

    for criterion in group.CriteriaList:
        pred = _criterion_to_where(criterion, cdm)
        if pred:
            predicates.append(pred)

    if group.Type == "ALL":
        combine_op = "AND"
    else:
        combine_op = "OR"

    demo_join = ""
    if has_demographic:
        demo_join = f"  INNER JOIN {cdm}.person p ON qe.person_id = p.person_id\n"

    demo_predicates = []
    for demo in group.DemographicCriteriaList:
        pred = _demographic_to_where(demo, cdm)
        if pred:
            demo_predicates.append(pred)

    all_predicates = predicates + demo_predicates

    where_clause = ""
    if all_predicates:
        where_clause = "  WHERE " + f"\n  {combine_op} ".join(all_predicates) + "\n"

    return (
        f"inclusion_{rule_idx} AS (\n"
        f"  SELECT DISTINCT qe.person_id\n"
        f"  FROM qualified_events qe\n"
        f"{demo_join}"
        f"{where_clause}"
        f")"
    )


def _end_strategy_cte(end_strategy, collapse_settings) -> str:
    """Build final_result CTE applying end strategy and ERA collapse."""
    if end_strategy and end_strategy.DateOffset:
        ds = end_strategy.DateOffset
        if ds.DateField == "StartDate":
            end_expr = f"DATE_ADD(qe.start_date, {ds.Offset})"
        else:
            end_expr = f"DATE_ADD(qe.end_date, {ds.Offset})"
    else:
        end_expr = "qe.end_date"

    if collapse_settings.CollapseType == "ERA" and collapse_settings.EraPad >= 0:
        pad = collapse_settings.EraPad
        return (
            f"pre_collapse AS (\n"
            f"  SELECT qe.person_id,\n"
            f"    qe.start_date,\n"
            f"    {end_expr} AS end_date\n"
            f"  FROM final_included qe\n"
            f"),\n"
            f"era_grouped AS (\n"
            f"  SELECT person_id, start_date, end_date,\n"
            f"    SUM(is_new_era) OVER (PARTITION BY person_id ORDER BY start_date) AS era_id\n"
            f"  FROM (\n"
            f"    SELECT person_id, start_date, end_date,\n"
            f"      CASE WHEN start_date <= DATE_ADD(\n"
            f"        LAG(end_date) OVER (PARTITION BY person_id ORDER BY start_date), {pad})\n"
            f"        THEN 0 ELSE 1 END AS is_new_era\n"
            f"    FROM pre_collapse\n"
            f"  ) t\n"
            f"),\n"
            f"final_result AS (\n"
            f"  SELECT person_id, MIN(start_date) AS start_date, MAX(end_date) AS end_date\n"
            f"  FROM era_grouped\n"
            f"  GROUP BY person_id, era_id\n"
            f")"
        )
    else:
        return (
            f"final_result AS (\n"
            f"  SELECT qe.person_id, qe.start_date, {end_expr} AS end_date\n"
            f"  FROM final_included qe\n"
            f")"
        )


def build_cohort_sql(
    expr: CirceExpression,
    cohort_id: int,
    cdm_schema: str,
    target_schema: str,
) -> list[str]:
    """
    Convert a CirceExpression to a list of SQL statements:
      [0] DELETE existing cohort rows
      [1] Main INSERT with CTE chain
      [2..] Attrition stats inserts
    """
    cdm = cdm_schema
    target = target_schema
    ctes = []

    # 1. Concept set CTEs
    cs_map = {}  # concept_set.id -> cte_index
    for idx, cs in enumerate(expr.ConceptSets):
        ctes.append(_concept_set_cte(cs.id, idx, cs.expression.items, cdm))
        cs_map[cs.id] = idx

    # 2. Primary event CTEs
    pc = expr.PrimaryCriteria
    first_only = pc.PrimaryCriteriaLimit == "First"
    n_primary = len(pc.CriteriaList)

    if n_primary == 0:
        # No primary criteria — select all persons from observation_period
        ctes.append(
            "primary_events_0 AS (\n"
            f"  SELECT person_id,\n"
            f"    observation_period_start_date AS start_date,\n"
            f"    observation_period_end_date AS end_date\n"
            f"  FROM {cdm}.observation_period\n"
            ")"
        )
        n_primary = 1
    else:
        for i, criterion in enumerate(pc.CriteriaList):
            domain_name = criterion.domain()
            if domain_name:
                domain_obj = getattr(criterion, domain_name)
                ctes.append(
                    _primary_events_cte(domain_name, domain_obj, i, cdm, first_only)
                )

    # 3. all_events + qualified_events
    all_ev_cte, qual_cte = _qualified_events_cte(
        pc.PrimaryCriteriaLimit,
        pc.ObservationWindow.PriorDays,
        pc.ObservationWindow.PostDays,
        cdm,
        n_primary,
    )
    ctes.append(all_ev_cte)
    ctes.append(qual_cte)

    # 4. Inclusion rule CTEs
    n_rules = len(expr.InclusionRules)
    for i, rule in enumerate(expr.InclusionRules):
        ctes.append(_inclusion_rule_cte(i, rule, cdm))

    # 5. final_included — apply all inclusion rule filters
    if n_rules == 0:
        ctes.append(
            "final_included AS (\n"
            "  SELECT person_id, start_date, end_date FROM qualified_events\n"
            ")"
        )
    else:
        inclusion_filters = "\n  AND ".join(
            [f"person_id IN (SELECT person_id FROM inclusion_{i})" for i in range(n_rules)]
        )
        ctes.append(
            f"final_included AS (\n"
            f"  SELECT person_id, start_date, end_date\n"
            f"  FROM qualified_events\n"
            f"  WHERE {inclusion_filters}\n"
            f")"
        )

    # 6. End strategy + ERA collapse
    end_strategy_sql = _end_strategy_cte(expr.EndStrategy, expr.CollapseSettings)
    ctes.append(end_strategy_sql)

    # Build the full CTE chain
    cte_block = ",\n".join(ctes)
    main_sql = (
        f"WITH\n{cte_block}\n"
        f"INSERT INTO {target}.cohort\n"
        f"  (cohort_definition_id, subject_id, cohort_start_date, cohort_end_date)\n"
        f"SELECT {cohort_id}, person_id, start_date, end_date FROM final_result"
    )

    # 7. Summary stats INSERT
    base_count_sql = (
        f"WITH\n{cte_block}\n"
        f"INSERT INTO {target}.cohort_summary_stats\n"
        f"  (cohort_definition_id, base_count, final_count, mode_id)\n"
        f"SELECT {cohort_id},\n"
        f"  (SELECT COUNT(DISTINCT person_id) FROM qualified_events) AS base_count,\n"
        f"  COUNT(DISTINCT person_id) AS final_count,\n"
        f"  0 AS mode_id\n"
        f"FROM final_result"
    )

    # 8. Inclusion rule metadata INSERT
    stats_statements = []
    for i, rule in enumerate(expr.InclusionRules):
        # cohort_inclusion row
        stats_statements.append(
            f"INSERT INTO {target}.cohort_inclusion\n"
            f"  (cohort_definition_id, rule_sequence, name, description)\n"
            f"VALUES ({cohort_id}, {i}, '{rule.name.replace(chr(39), chr(39)*2)}', "
            f"'{rule.description.replace(chr(39), chr(39)*2)}')"
        )

    # 9. Inclusion stats — use a single CTE for each rule
    for i in range(n_rules):
        incl_stat_ctes = ctes[:ctes.index(next(c for c in ctes if c.startswith("final_included")))]
        # Build a simpler stats query
        stats_cte_block = ",\n".join(incl_stat_ctes)
        stats_statements.append(
            f"WITH\n{cte_block}\n"
            f"INSERT INTO {target}.cohort_inclusion_stats\n"
            f"  (cohort_definition_id, rule_sequence, person_count, gain_count, person_total, mode_id)\n"
            f"SELECT {cohort_id}, {i},\n"
            f"  COUNT(DISTINCT fr.person_id) AS person_count,\n"
            f"  COUNT(DISTINCT qe.person_id) - COUNT(DISTINCT fr.person_id) AS gain_count,\n"
            f"  COUNT(DISTINCT qe.person_id) AS person_total,\n"
            f"  0 AS mode_id\n"
            f"FROM qualified_events qe\n"
            f"LEFT JOIN final_included fr ON qe.person_id = fr.person_id"
        )

    delete_sql = f"DELETE FROM {target}.cohort WHERE cohort_definition_id = {cohort_id}"
    delete_stats = f"DELETE FROM {target}.cohort_summary_stats WHERE cohort_definition_id = {cohort_id}"
    delete_incl = f"DELETE FROM {target}.cohort_inclusion WHERE cohort_definition_id = {cohort_id}"
    delete_incl_stats = f"DELETE FROM {target}.cohort_inclusion_stats WHERE cohort_definition_id = {cohort_id}"

    return [delete_sql, delete_stats, delete_incl, delete_incl_stats, main_sql, base_count_sql] + stats_statements
