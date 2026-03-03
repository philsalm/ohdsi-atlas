from fastapi import APIRouter, HTTPException
from ..database import execute_statement
from ..config import app_config

router = APIRouter(prefix="/api/atlas_tables", tags=["atlas_tables"])

ATLAS_TABLES = [
    # App metadata
    ("atlas_concept_set",
     "concept_set_id INT, name STRING, created_at TIMESTAMP, updated_at TIMESTAMP"),
    ("atlas_concept_set_item",
     "concept_set_id INT, concept_id BIGINT, concept_name STRING, domain_id STRING, "
     "vocabulary_id STRING, is_excluded BOOLEAN, include_descendants BOOLEAN, include_mapped BOOLEAN"),
    ("atlas_cohort_definition",
     "cohort_id INT, name STRING, description STRING, circe_expression STRING, "
     "created_at TIMESTAMP, updated_at TIMESTAMP"),
    # OHDSI standard result tables
    ("cohort",
     "cohort_definition_id BIGINT, subject_id BIGINT, cohort_start_date DATE, cohort_end_date DATE"),
    ("cohort_inclusion",
     "cohort_definition_id BIGINT, rule_sequence INT, name STRING, description STRING"),
    ("cohort_inclusion_result",
     "cohort_definition_id BIGINT, inclusion_rule_mask BIGINT, person_count BIGINT, mode_id INT"),
    ("cohort_inclusion_stats",
     "cohort_definition_id BIGINT, rule_sequence INT, person_count BIGINT, "
     "gain_count BIGINT, person_total BIGINT, mode_id INT"),
    ("cohort_summary_stats",
     "cohort_definition_id BIGINT, base_count BIGINT, final_count BIGINT, mode_id INT"),
    ("cohort_censor_stats",
     "cohort_definition_id BIGINT, lost_count BIGINT"),
]


@router.post("/create")
def create_tables():
    if not app_config.is_configured():
        raise HTTPException(status_code=400, detail="App not fully configured.")

    target = f"`{app_config.target_catalog}`.`{app_config.target_schema}`"
    created = []
    errors = []

    for table_name, columns in ATLAS_TABLES:
        ddl = f"CREATE TABLE IF NOT EXISTS {target}.{table_name} ({columns})"
        try:
            execute_statement(ddl)
            created.append(table_name)
        except Exception as e:
            errors.append(f"{table_name}: {e}")

    if errors:
        raise HTTPException(
            status_code=500,
            detail={"message": "Some tables failed to create", "errors": errors, "tables_created": created},
        )

    return {"tables_created": created, "message": f"{len(created)} tables ready."}
