from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from typing import List
import io
import csv
from ..database import execute_query
from ..config import app_config

router = APIRouter(prefix="/api/results", tags=["results"])


def _target():
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")
    return f"`{app_config.target_catalog}`.`{app_config.target_schema}`"


@router.get("/counts")
def get_counts():
    t = _target()
    try:
        rows = execute_query(
            f"""
            SELECT c.cohort_definition_id,
                   d.name AS cohort_name,
                   COUNT(DISTINCT c.subject_id) AS subject_count,
                   COUNT(*) AS entry_count
            FROM {t}.cohort c
            LEFT JOIN {t}.atlas_cohort_definition d
                   ON c.cohort_definition_id = d.cohort_id
            GROUP BY c.cohort_definition_id, d.name
            ORDER BY c.cohort_definition_id
            """
        )
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats")
def get_summary_stats():
    t = _target()
    try:
        rows = execute_query(
            f"""
            SELECT s.cohort_definition_id,
                   d.name AS cohort_name,
                   s.base_count,
                   s.final_count
            FROM {t}.cohort_summary_stats s
            LEFT JOIN {t}.atlas_cohort_definition d
                   ON s.cohort_definition_id = d.cohort_id
            ORDER BY s.cohort_definition_id
            """
        )
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/attrition/{cohort_id}")
def get_attrition(cohort_id: int):
    t = _target()
    try:
        rows = execute_query(
            f"""
            SELECT s.rule_sequence,
                   COALESCE(i.name, CONCAT('Rule ', CAST(s.rule_sequence AS STRING))) AS name,
                   s.person_count,
                   s.gain_count,
                   s.person_total
            FROM {t}.cohort_inclusion_stats s
            LEFT JOIN {t}.cohort_inclusion i
                   ON s.cohort_definition_id = i.cohort_definition_id
                  AND s.rule_sequence = i.rule_sequence
            WHERE s.cohort_definition_id = ?
            ORDER BY s.rule_sequence
            """,
            [cohort_id],
        )
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/export")
def export_csv(cohort_ids: List[int] = None):
    t = _target()
    try:
        if cohort_ids:
            id_list = ", ".join(str(i) for i in cohort_ids)
            where = f"WHERE c.cohort_definition_id IN ({id_list})"
        else:
            where = ""

        rows = execute_query(
            f"""
            SELECT c.cohort_definition_id, d.name AS cohort_name,
                   c.subject_id, c.cohort_start_date, c.cohort_end_date
            FROM {t}.cohort c
            LEFT JOIN {t}.atlas_cohort_definition d ON c.cohort_definition_id = d.cohort_id
            {where}
            ORDER BY c.cohort_definition_id, c.subject_id
            """
        )

        output = io.StringIO()
        writer = csv.DictWriter(
            output,
            fieldnames=["cohort_definition_id", "cohort_name", "subject_id",
                        "cohort_start_date", "cohort_end_date"],
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(row)

        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=cohort_export.csv"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
