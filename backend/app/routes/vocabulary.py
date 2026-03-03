from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from ..database import execute_query
from ..config import app_config

router = APIRouter(prefix="/api/vocabulary", tags=["vocabulary"])


def _cdm():
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")
    return f"`{app_config.cdm_catalog}`.`{app_config.cdm_schema}`"


@router.get("/search")
def search_concepts(
    q: str = Query(default="", min_length=0),
    domain_id: Optional[str] = None,
    vocabulary_id: Optional[str] = None,
    standard_only: bool = True,
    limit: int = Query(default=100, le=500),
):
    cdm = _cdm()
    conditions = ["UPPER(concept_name) LIKE UPPER(?)"]
    params: list = [f"%{q}%"]

    if standard_only:
        conditions.append("standard_concept = 'S'")
    if domain_id:
        conditions.append("domain_id = ?")
        params.append(domain_id)
    if vocabulary_id:
        conditions.append("vocabulary_id = ?")
        params.append(vocabulary_id)

    where = " AND ".join(conditions)
    sql = (
        f"SELECT concept_id, concept_name, domain_id, vocabulary_id, "
        f"standard_concept, concept_code "
        f"FROM {cdm}.concept "
        f"WHERE {where} "
        f"LIMIT {limit}"
    )
    try:
        return execute_query(sql, params)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/concept/{concept_id}")
def get_concept(concept_id: int):
    cdm = _cdm()
    try:
        rows = execute_query(
            f"SELECT concept_id, concept_name, domain_id, vocabulary_id, "
            f"standard_concept, concept_code, valid_start_date, valid_end_date "
            f"FROM {cdm}.concept WHERE concept_id = ?",
            [concept_id],
        )
        if not rows:
            raise HTTPException(status_code=404, detail="Concept not found")
        return rows[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/descendants/{concept_id}")
def get_descendants(concept_id: int, limit: int = Query(default=200, le=1000)):
    cdm = _cdm()
    try:
        rows = execute_query(
            f"SELECT ca.descendant_concept_id, c.concept_name, c.domain_id, "
            f"c.vocabulary_id, ca.min_levels_of_separation, ca.max_levels_of_separation "
            f"FROM {cdm}.concept_ancestor ca "
            f"JOIN {cdm}.concept c ON ca.descendant_concept_id = c.concept_id "
            f"WHERE ca.ancestor_concept_id = ? AND ca.descendant_concept_id != ? "
            f"ORDER BY ca.min_levels_of_separation "
            f"LIMIT {limit}",
            [concept_id, concept_id],
        )
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/related/{concept_id}")
def get_related(concept_id: int, limit: int = Query(default=200, le=500)):
    cdm = _cdm()
    try:
        rows = execute_query(
            f"SELECT cr.concept_id_2, c.concept_name, c.domain_id, "
            f"c.vocabulary_id, cr.relationship_id "
            f"FROM {cdm}.concept_relationship cr "
            f"JOIN {cdm}.concept c ON cr.concept_id_2 = c.concept_id "
            f"WHERE cr.concept_id_1 = ? AND cr.invalid_reason IS NULL "
            f"LIMIT {limit}",
            [concept_id],
        )
        return rows
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/domains")
def list_domains():
    cdm = _cdm()
    try:
        rows = execute_query(f"SELECT DISTINCT domain_id FROM {cdm}.concept ORDER BY domain_id")
        return [r["domain_id"] for r in rows if r.get("domain_id")]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
