import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from ..database import execute_query, execute_statement
from ..config import app_config
from ..circe.models import CirceExpression

router = APIRouter(prefix="/api/definitions", tags=["definitions"])


def _target():
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")
    return f"`{app_config.target_catalog}`.`{app_config.target_schema}`"


class DefinitionCreate(BaseModel):
    name: str
    description: str = ""
    circe_expression: Optional[str] = None  # JSON string


class DefinitionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    circe_expression: Optional[str] = None


@router.get("")
def list_definitions():
    t = _target()
    try:
        return execute_query(
            f"SELECT cohort_id, name, description, created_at, updated_at "
            f"FROM {t}.atlas_cohort_definition ORDER BY cohort_id"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("", status_code=201)
def create_definition(body: DefinitionCreate):
    t = _target()
    try:
        rows = execute_query(
            f"SELECT COALESCE(MAX(cohort_id), 0) + 1 AS next_id FROM {t}.atlas_cohort_definition"
        )
        next_id = rows[0]["next_id"]
        expr_json = body.circe_expression or json.dumps(CirceExpression().model_dump())
        execute_statement(
            f"INSERT INTO {t}.atlas_cohort_definition "
            f"(cohort_id, name, description, circe_expression, created_at, updated_at) "
            f"VALUES (?, ?, ?, ?, current_timestamp(), current_timestamp())",
            [next_id, body.name, body.description, expr_json],
        )
        return {"cohort_id": next_id, "name": body.name}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{cohort_id}")
def get_definition(cohort_id: int):
    t = _target()
    try:
        rows = execute_query(
            f"SELECT cohort_id, name, description, circe_expression, created_at, updated_at "
            f"FROM {t}.atlas_cohort_definition WHERE cohort_id = ?",
            [cohort_id],
        )
        if not rows:
            raise HTTPException(status_code=404, detail="Cohort definition not found")
        row = rows[0]
        # Parse expression JSON for the response
        try:
            row["circe_expression"] = json.loads(row["circe_expression"] or "{}")
        except Exception:
            row["circe_expression"] = {}
        return row
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{cohort_id}")
def update_definition(cohort_id: int, body: DefinitionUpdate):
    t = _target()
    try:
        # Verify exists
        rows = execute_query(
            f"SELECT cohort_id FROM {t}.atlas_cohort_definition WHERE cohort_id = ?",
            [cohort_id],
        )
        if not rows:
            raise HTTPException(status_code=404, detail="Cohort definition not found")

        updates = []
        params = []
        if body.name is not None:
            updates.append("name = ?")
            params.append(body.name)
        if body.description is not None:
            updates.append("description = ?")
            params.append(body.description)
        if body.circe_expression is not None:
            updates.append("circe_expression = ?")
            params.append(body.circe_expression)

        updates.append("updated_at = current_timestamp()")
        params.append(cohort_id)

        execute_statement(
            f"UPDATE {t}.atlas_cohort_definition SET {', '.join(updates)} WHERE cohort_id = ?",
            params,
        )
        return {"cohort_id": cohort_id, "status": "updated"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{cohort_id}", status_code=204)
def delete_definition(cohort_id: int):
    t = _target()
    try:
        execute_statement(
            f"DELETE FROM {t}.atlas_cohort_definition WHERE cohort_id = ?",
            [cohort_id],
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
