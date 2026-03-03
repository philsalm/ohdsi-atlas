"""
Seed vocabulary tables for OHDSI Atlas demo.

Creates concept, concept_ancestor, and concept_relationship tables
in the CDM schema with ~20 standard OMOP concepts sufficient for
vocabulary search and CIRCE concept set expansion on demo data.

Usage:
  export DATABRICKS_HOST=https://your-workspace.azuredatabricks.net
  export DATABRICKS_TOKEN=dapi...
  python3 scripts/seed_vocabulary.py \
    --catalog ai_dev_kit_demo_catalog \
    --schema omop_cdm \
    --http-path /sql/1.0/warehouses/YOUR_WAREHOUSE_ID
"""

import argparse
import os
import sys
from databricks import sql as dbsql


def get_conn(host: str, token: str, http_path: str):
    return dbsql.connect(
        server_hostname=host.replace("https://", "").rstrip("/"),
        http_path=http_path,
        access_token=token,
    )


CONCEPTS = [
    # (concept_id, concept_name, domain_id, vocabulary_id, concept_class_id, standard_concept, concept_code)
    (201826, "Type 2 diabetes mellitus", "Condition", "SNOMED", "Clinical Finding", "S", "44054006"),
    (316866, "Hypertensive disorder", "Condition", "SNOMED", "Clinical Finding", "S", "38341003"),
    (433736, "Obesity", "Condition", "SNOMED", "Clinical Finding", "S", "414916001"),
    (313217, "Atrial fibrillation", "Condition", "SNOMED", "Clinical Finding", "S", "49436004"),
    (4193704, "Diabetic ketoacidosis", "Condition", "SNOMED", "Clinical Finding", "S", "420422005"),
    (443767, "Chronic kidney disease", "Condition", "SNOMED", "Clinical Finding", "S", "709044004"),
    (320128, "Essential hypertension", "Condition", "SNOMED", "Clinical Finding", "S", "59621000"),
    (1503297, "Metformin", "Drug", "RxNorm", "Ingredient", "S", "6809"),
    (1308216, "Lisinopril", "Drug", "RxNorm", "Ingredient", "S", "29046"),
    (1545958, "Atorvastatin", "Drug", "RxNorm", "Ingredient", "S", "83367"),
    (1334456, "Insulin glargine", "Drug", "RxNorm", "Ingredient", "S", "274783"),
    (1351461, "Metoprolol", "Drug", "RxNorm", "Ingredient", "S", "41493"),
    (8507, "MALE", "Gender", "Gender", "Gender", "S", "M"),
    (8532, "FEMALE", "Gender", "Gender", "Gender", "S", "F"),
    (9202, "Outpatient Visit", "Visit", "Visit", "Visit", "S", "EROUT"),
    (9201, "Inpatient Visit", "Visit", "Visit", "Visit", "S", "IP"),
    (9203, "Emergency Room Visit", "Visit", "Visit", "Visit", "S", "ER"),
    (4215685, "HbA1c measurement", "Measurement", "SNOMED", "Clinical Finding", "S", "43396009"),
    (3004249, "Systolic blood pressure", "Measurement", "LOINC", "Lab Test", "S", "8480-6"),
    (3012888, "Diastolic blood pressure", "Measurement", "LOINC", "Lab Test", "S", "8462-4"),
]

# concept_ancestor: (ancestor_concept_id, descendant_concept_id, min_levels, max_levels)
ANCESTORS = [
    # T2DM hierarchy
    (201826, 201826, 0, 0),
    (201826, 4193704, 1, 1),   # DKA is a complication
    # Hypertension hierarchy
    (316866, 316866, 0, 0),
    (316866, 320128, 1, 1),    # Essential HTN under HTN
    # Metformin clinical drugs (simulated descendants)
    (1503297, 1503297, 0, 0),
    # Lisinopril
    (1308216, 1308216, 0, 0),
    # Atorvastatin
    (1545958, 1545958, 0, 0),
    # Obesity
    (433736, 433736, 0, 0),
    # AFib
    (313217, 313217, 0, 0),
    # CKD
    (443767, 443767, 0, 0),
]

# concept_relationship: (concept_id_1, concept_id_2, relationship_id, invalid_reason)
RELATIONSHIPS = [
    (201826, 4193704, "Has complication", None),
    (4193704, 201826, "Complication of", None),
    (316866, 320128, "Subsumes", None),
    (320128, 316866, "Is a", None),
    (1503297, 201826, "Indicated for", None),
    (1308216, 316866, "Indicated for", None),
    (1545958, 316866, "Indicated for", None),
]


def run(catalog: str, schema: str, http_path: str):
    host = os.environ.get("DATABRICKS_HOST", "")
    token = os.environ.get("DATABRICKS_TOKEN", "")
    if not host or not token:
        print("ERROR: Set DATABRICKS_HOST and DATABRICKS_TOKEN environment variables.")
        sys.exit(1)

    full_schema = f"`{catalog}`.`{schema}`"
    print(f"Connecting to {host}…")

    with get_conn(host, token, http_path) as conn:
        with conn.cursor() as cur:
            print("Creating concept table…")
            cur.execute(f"""
                CREATE TABLE IF NOT EXISTS {full_schema}.concept (
                    concept_id BIGINT,
                    concept_name STRING,
                    domain_id STRING,
                    vocabulary_id STRING,
                    concept_class_id STRING,
                    standard_concept STRING,
                    concept_code STRING,
                    valid_start_date DATE,
                    valid_end_date DATE,
                    invalid_reason STRING
                )
            """)

            print("Creating concept_ancestor table…")
            cur.execute(f"""
                CREATE TABLE IF NOT EXISTS {full_schema}.concept_ancestor (
                    ancestor_concept_id BIGINT,
                    descendant_concept_id BIGINT,
                    min_levels_of_separation INT,
                    max_levels_of_separation INT
                )
            """)

            print("Creating concept_relationship table…")
            cur.execute(f"""
                CREATE TABLE IF NOT EXISTS {full_schema}.concept_relationship (
                    concept_id_1 BIGINT,
                    concept_id_2 BIGINT,
                    relationship_id STRING,
                    valid_start_date DATE,
                    valid_end_date DATE,
                    invalid_reason STRING
                )
            """)

            print("Clearing existing seed data…")
            concept_ids = ", ".join(str(c[0]) for c in CONCEPTS)
            cur.execute(f"DELETE FROM {full_schema}.concept WHERE concept_id IN ({concept_ids})")
            cur.execute(f"DELETE FROM {full_schema}.concept_ancestor WHERE ancestor_concept_id IN ({concept_ids})")
            cur.execute(f"DELETE FROM {full_schema}.concept_relationship WHERE concept_id_1 IN ({concept_ids})")

            print(f"Inserting {len(CONCEPTS)} concepts…")
            for c in CONCEPTS:
                cur.execute(
                    f"INSERT INTO {full_schema}.concept VALUES (?, ?, ?, ?, ?, ?, ?, DATE('2000-01-01'), DATE('2099-12-31'), NULL)",
                    list(c),
                )

            print(f"Inserting {len(ANCESTORS)} concept_ancestor rows…")
            for a in ANCESTORS:
                cur.execute(
                    f"INSERT INTO {full_schema}.concept_ancestor VALUES (?, ?, ?, ?)",
                    list(a),
                )

            print(f"Inserting {len(RELATIONSHIPS)} concept_relationship rows…")
            for r in RELATIONSHIPS:
                cur.execute(
                    f"INSERT INTO {full_schema}.concept_relationship VALUES (?, ?, ?, DATE('2000-01-01'), DATE('2099-12-31'), ?)",
                    list(r),
                )

    print("Done. Vocabulary seed complete.")
    print(f"\nKey concepts loaded:")
    print(f"  201826  = Type 2 diabetes mellitus (Condition/SNOMED)")
    print(f"  316866  = Hypertensive disorder (Condition/SNOMED)")
    print(f"  1503297 = Metformin (Drug/RxNorm)")
    print(f"  8507    = MALE, 8532 = FEMALE (Gender)")
    print(f"  9202    = Outpatient Visit")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed OMOP vocabulary tables for Atlas demo")
    parser.add_argument("--catalog", required=True, help="Unity Catalog catalog name")
    parser.add_argument("--schema", required=True, help="Schema name (e.g. omop_cdm)")
    parser.add_argument("--http-path", required=True, help="SQL warehouse HTTP path")
    args = parser.parse_args()
    run(args.catalog, args.schema, args.http_path)
