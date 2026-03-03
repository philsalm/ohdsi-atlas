import json
import uuid
from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from ..database import execute_query, execute_statement
from ..config import app_config
from ..circe.models import CirceExpression
from ..circe.sql_builder import build_cohort_sql

router = APIRouter(prefix="/api/generate", tags=["generation"])


class GenerateRequest(BaseModel):
    cohort_ids: List[int]


class GenerationJob(BaseModel):
    job_id: str
    status: str
    total: int
    completed: int
    current_cohort: Optional[str] = None
    errors: List[str] = []


# In-memory job store
_jobs: dict[str, GenerationJob] = {}


def _run_generation(job_id: str, cohort_ids: List[int]):
    job = _jobs[job_id]
    target = f"`{app_config.target_catalog}`.`{app_config.target_schema}`"
    cdm = f"`{app_config.cdm_catalog}`.`{app_config.cdm_schema}`"

    for cohort_id in cohort_ids:
        try:
            rows = execute_query(
                f"SELECT name, circe_expression FROM {target}.atlas_cohort_definition "
                f"WHERE cohort_id = ?",
                [cohort_id],
            )
        except Exception as e:
            job.errors.append(f"Cohort {cohort_id}: failed to fetch definition — {e}")
            job.completed += 1
            continue

        if not rows:
            job.errors.append(f"Cohort {cohort_id}: definition not found")
            job.completed += 1
            continue

        cohort_name = rows[0]["name"]
        expr_json = rows[0]["circe_expression"] or "{}"
        job.current_cohort = cohort_name

        try:
            expr = CirceExpression.model_validate(json.loads(expr_json))
        except Exception as e:
            job.errors.append(f"Cohort {cohort_id} ({cohort_name}): invalid expression — {e}")
            job.completed += 1
            continue

        try:
            statements = build_cohort_sql(
                expr,
                cohort_id,
                cdm,
                target,
            )
            for stmt in statements:
                execute_statement(stmt)
        except Exception as e:
            job.errors.append(f"Cohort {cohort_id} ({cohort_name}): {e}")

        job.completed += 1

    job.status = "completed" if not job.errors else "failed"
    job.current_cohort = None


@router.post("", response_model=GenerationJob, status_code=202)
def start_generation(req: GenerateRequest, background_tasks: BackgroundTasks):
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")
    if not req.cohort_ids:
        raise HTTPException(status_code=400, detail="No cohort IDs provided.")

    job_id = str(uuid.uuid4())
    job = GenerationJob(
        job_id=job_id,
        status="running",
        total=len(req.cohort_ids),
        completed=0,
    )
    _jobs[job_id] = job
    background_tasks.add_task(_run_generation, job_id, req.cohort_ids)
    return job


@router.get("/{job_id}", response_model=GenerationJob)
def get_job_status(job_id: str):
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return job
