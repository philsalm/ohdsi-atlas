from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from ..database import execute_query, execute_statement
from ..config import app_config

router = APIRouter(prefix="/api/concept_sets", tags=["concept_sets"])


def _target():
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")
    return f"`{app_config.target_catalog}`.`{app_config.target_schema}`"


class ConceptSetCreate(BaseModel):
    name: str


class ConceptSetItemIn(BaseModel):
    concept_id: int
    concept_name: str = ""
    domain_id: str = ""
    vocabulary_id: str = ""
    is_excluded: bool = False
    include_descendants: bool = False
    include_mapped: bool = False


@router.get("")
def list_concept_sets():
    t = _target()
    try:
        return execute_query(
            f"SELECT concept_set_id, name, created_at, updated_at "
            f"FROM {t}.atlas_concept_set ORDER BY concept_set_id"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("", status_code=201)
def create_concept_set(body: ConceptSetCreate):
    t = _target()
    try:
        # Get next ID
        rows = execute_query(f"SELECT COALESCE(MAX(concept_set_id), 0) + 1 AS next_id FROM {t}.atlas_concept_set")
        next_id = rows[0]["next_id"]
        execute_statement(
            f"INSERT INTO {t}.atlas_concept_set (concept_set_id, name, created_at, updated_at) "
            f"VALUES (?, ?, current_timestamp(), current_timestamp())",
            [next_id, body.name],
        )
        return {"concept_set_id": next_id, "name": body.name}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{concept_set_id}")
def get_concept_set(concept_set_id: int):
    t = _target()
    try:
        cs_rows = execute_query(
            f"SELECT concept_set_id, name, created_at, updated_at "
            f"FROM {t}.atlas_concept_set WHERE concept_set_id = ?",
            [concept_set_id],
        )
        if not cs_rows:
            raise HTTPException(status_code=404, detail="Concept set not found")
        item_rows = execute_query(
            f"SELECT concept_id, concept_name, domain_id, vocabulary_id, "
            f"is_excluded, include_descendants, include_mapped "
            f"FROM {t}.atlas_concept_set_item WHERE concept_set_id = ? ORDER BY concept_id",
            [concept_set_id],
        )
        return {**cs_rows[0], "items": item_rows}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{concept_set_id}", status_code=204)
def delete_concept_set(concept_set_id: int):
    t = _target()
    try:
        execute_statement(
            f"DELETE FROM {t}.atlas_concept_set_item WHERE concept_set_id = ?",
            [concept_set_id],
        )
        execute_statement(
            f"DELETE FROM {t}.atlas_concept_set WHERE concept_set_id = ?",
            [concept_set_id],
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{concept_set_id}/items")
def replace_items(concept_set_id: int, items: List[ConceptSetItemIn]):
    t = _target()
    try:
        # Verify concept set exists
        cs_rows = execute_query(
            f"SELECT concept_set_id FROM {t}.atlas_concept_set WHERE concept_set_id = ?",
            [concept_set_id],
        )
        if not cs_rows:
            raise HTTPException(status_code=404, detail="Concept set not found")

        # Replace items
        execute_statement(
            f"DELETE FROM {t}.atlas_concept_set_item WHERE concept_set_id = ?",
            [concept_set_id],
        )
        for item in items:
            execute_statement(
                f"INSERT INTO {t}.atlas_concept_set_item "
                f"(concept_set_id, concept_id, concept_name, domain_id, vocabulary_id, "
                f"is_excluded, include_descendants, include_mapped) "
                f"VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                [concept_set_id, item.concept_id, item.concept_name, item.domain_id,
                 item.vocabulary_id, item.is_excluded, item.include_descendants, item.include_mapped],
            )

        # Update timestamp
        execute_statement(
            f"UPDATE {t}.atlas_concept_set SET updated_at = current_timestamp() "
            f"WHERE concept_set_id = ?",
            [concept_set_id],
        )
        return {"concept_set_id": concept_set_id, "item_count": len(items)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
