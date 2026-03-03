# OHDSI Atlas — Databricks App

A full reimplementation of [OHDSI Atlas](https://github.com/OHDSI/Atlas) as a native **Databricks App**, targeting OMOP CDM data already in Unity Catalog. No SQL required from users — build cohorts visually using the full CIRCE expression engine.

![OHDSI Atlas on Databricks](https://img.shields.io/badge/Databricks-Apps-orange) ![Python](https://img.shields.io/badge/Python-FastAPI-blue) ![React](https://img.shields.io/badge/React-Vite-61dafb)

---

## Features

| Module | Description |
|--------|-------------|
| **Configure** | Select SQL Warehouse, CDM schema, and target schema. Initialize all 9 OHDSI result tables with one click. |
| **Vocabulary** | Search OMOP concepts by name or domain. View concept detail, descendants, and hierarchy. |
| **Concept Sets** | Create and manage named concept sets. Add concepts with `includeDescendants` and `isExcluded` flags — expanded at generation time via `concept_ancestor`. |
| **Cohort Builder** | Full visual CIRCE expression editor: entry events (7 domains), observation window, inclusion rules with demographic criteria (age, gender), cohort exit strategy, ERA collapse. |
| **Generate** | Select cohorts, run async generation with 2-second progress polling. |
| **Results** | Cohort subject counts, entries, attrition waterfall chart, CSV export. |

## Architecture

```
ohdsi-atlas/
├── app.yaml                      # Databricks Apps entry point
├── run.py                        # sys.path shim → backend/main.py
├── requirements.txt
├── backend/
│   ├── main.py                   # FastAPI app + /api/configure + SPA fallback
│   └── app/
│       ├── config.py             # AppConfig singleton, dual-mode auth
│       ├── database.py           # get_connection(), execute_query/statement
│       ├── circe/
│       │   ├── models.py         # Full CIRCE Pydantic type hierarchy
│       │   └── sql_builder.py    # CirceExpression → Spark SQL CTE chain
│       └── routes/
│           ├── workspace.py      # GET warehouses / catalogs / schemas
│           ├── atlas_tables.py   # POST /api/atlas_tables/create
│           ├── vocabulary.py     # Concept search, descendants, related
│           ├── concept_sets.py   # CRUD + item management
│           ├── definitions.py    # CRUD for CIRCE JSON definitions
│           ├── generation.py     # Async generation + job polling
│           └── results.py        # Counts, attrition, CSV export
├── frontend/                     # React + Vite + TypeScript
│   └── src/
│       ├── pages/                # Configure, Vocabulary, ConceptSets,
│       │   └── ...               #   ConceptSetEditor, Cohorts, CohortBuilder,
│       │                         #   Generate, Results
│       └── components/           # DomainCriterionForm, InclusionRuleEditor,
│           └── ...               #   DemographicCriterionForm, EndStrategyForm,
│                                 #   ConceptSearchModal, AttritionChart, ...
└── scripts/
    └── seed_vocabulary.py        # Seeds demo OMOP concepts into CDM schema
```

**Stack:** FastAPI + `databricks-sql-connector` backend, React/Vite/TypeScript frontend.
**Data:** All OMOP CDM source data and cohort results live in Unity Catalog — no Lakebase required.

## Prerequisites

- Databricks workspace (AWS, Azure, or GCP)
- Unity Catalog enabled
- OMOP CDM data in a Unity Catalog schema (at minimum: `person`, `observation_period`, and at least one domain table such as `condition_occurrence`)
- A SQL Warehouse
- Databricks CLI installed and authenticated (`databricks auth login`)

> **Vocabulary tables required:** Concept vocabulary search and CIRCE concept set expansion with `includeDescendants` require `concept`, `concept_ancestor`, and `concept_relationship` tables in your CDM schema. If you're using a demo dataset that doesn't include them, run the seed script (see below).

---

## Deploying to a New Workspace

### 1. Clone the repo

```bash
git clone https://github.com/philsalm/ohdsi-atlas.git
cd ohdsi-atlas
```

### 2. Build the frontend

```bash
cd frontend
npm install --legacy-peer-deps
npm run build          # outputs to ../backend/static/
cd ..
```

### 3. Authenticate the Databricks CLI

```bash
databricks auth login --host https://your-workspace.cloud.databricks.com --profile my-profile
```

### 4. Create the app

```bash
databricks apps create ohdsi-atlas \
  --description "OHDSI Atlas — CIRCE cohort builder on OMOP CDM" \
  -p my-profile
```

### 5. Upload source files

Sync the project to your Databricks workspace, excluding build artifacts and dependencies:

```bash
databricks workspace import-dir . \
  /Workspace/Users/you@example.com/apps/ohdsi-atlas \
  --exclude ".git" \
  --exclude "node_modules" \
  --exclude ".venv" \
  --exclude "__pycache__" \
  --exclude "frontend/src" \
  --exclude "frontend/public" \
  --exclude "frontend/node_modules" \
  --exclude ".databricks" \
  -p my-profile
```

> **Important:** Make sure `backend/static/` (the built frontend) is included — don't exclude it.

### 6. Deploy

```bash
databricks apps deploy ohdsi-atlas \
  --source-code-path /Workspace/Users/you@example.com/apps/ohdsi-atlas \
  -p my-profile
```

### 7. Grant the app's service principal permissions

After the first deploy, find the service principal name:

```bash
databricks apps get ohdsi-atlas -p my-profile | python3 -c \
  "import json,sys; d=json.load(sys.stdin); print(d['service_principal_name'], d['service_principal_client_id'])"
```

Then grant it access to:

**SQL Warehouse** — via Databricks UI: Compute → SQL Warehouses → your warehouse → Permissions → Add the SP with *Can use*.

**Unity Catalog** — run in a notebook or via CLI:

```sql
-- On the catalog containing your CDM schema
GRANT USE CATALOG ON CATALOG your_catalog TO `<sp-application-id>`;

-- On the CDM schema (read access for vocabulary + domain tables)
GRANT USE SCHEMA, SELECT ON SCHEMA your_catalog.omop_cdm TO `<sp-application-id>`;

-- On the target schema (write access for cohort results)
GRANT USE SCHEMA, SELECT, MODIFY, CREATE TABLE ON SCHEMA your_catalog.cohort_results TO `<sp-application-id>`;
```

### 8. Open the app

```bash
databricks apps get ohdsi-atlas -p my-profile | python3 -c \
  "import json,sys; print(json.load(sys.stdin)['url'])"
```

---

## First-Time Setup (in the app UI)

1. **Configure** → Select your SQL Warehouse → CDM catalog/schema → Target catalog/schema → **Save Configuration**
2. Click **Initialize Tables** — creates the 9 OHDSI result tables in the target schema
3. Go to **Vocabulary** → search for a concept (e.g. "diabetes") to confirm the CDM vocabulary tables are accessible

---

## Seeding Demo Vocabulary Data

If your CDM schema doesn't have `concept`, `concept_ancestor`, or `concept_relationship` tables, run the seed script to create them with ~20 standard OMOP concepts for demo purposes:

```bash
export DATABRICKS_HOST=https://your-workspace.cloud.databricks.com
export DATABRICKS_TOKEN=<your-pat-or-oauth-token>

python3 scripts/seed_vocabulary.py \
  --catalog your_catalog \
  --schema omop_cdm \
  --http-path /sql/1.0/warehouses/<warehouse-id>
```

**Concepts included:** Type 2 diabetes (201826), Hypertension (316866), AFib (313217), Obesity (433736), CKD (443767), Metformin (1503297), Lisinopril (1308216), Atorvastatin (1545958), Insulin glargine (1334456), Metoprolol (1351461), Male/Female gender concepts, Outpatient/Inpatient/ER visits, HbA1c, blood pressure measurements.

---

## CIRCE SQL Builder

The core of the app is a Python implementation of the CIRCE cohort expression engine (`backend/app/circe/sql_builder.py`). It converts a `CirceExpression` JSON object into a Spark SQL CTE chain:

1. **Concept set CTEs** — expand included concepts via `concept_ancestor`, subtract excluded concepts
2. **Primary event CTEs** — per-domain queries (condition, drug, measurement, observation, visit, death, procedure) with date and occurrence count filters
3. **Qualified events** — apply `PrimaryCriteriaLimit` (First/Last/All) and observation window
4. **Inclusion rule CTEs** — correlated subqueries for domain criteria + demographic joins (age, gender)
5. **Final filtered** — qualified events satisfying ALL/ANY inclusion rules
6. **End strategy + ERA collapse** — date offset or observation period end; ERA collapse with configurable gap
7. **INSERT** into `cohort` + attrition stats into `cohort_inclusion_stats`

---

## Result Tables

All 9 tables follow the [OHDSI WebAPI schema](https://github.com/OHDSI/CommonDataModel):

| Table | Contents |
|-------|----------|
| `atlas_concept_set` | App metadata: named concept sets |
| `atlas_concept_set_item` | Concepts per set with includeDescendants/isExcluded flags |
| `atlas_cohort_definition` | Cohort definitions with CIRCE JSON expression |
| `cohort` | Generated cohort membership (subject × start/end date) |
| `cohort_inclusion` | Inclusion rule names per cohort |
| `cohort_inclusion_result` | Inclusion rule bitmask counts |
| `cohort_inclusion_stats` | Per-rule subject counts for attrition |
| `cohort_summary_stats` | Base and final subject counts |
| `cohort_censor_stats` | Censoring statistics |

---

## Local Development

```bash
# Backend
cd backend
pip install -r ../requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (separate terminal)
cd frontend
npm install --legacy-peer-deps
npm run dev   # proxies /api/* to localhost:8000
```

The frontend dev server runs on `http://localhost:5173`.

---

## License

Apache 2.0
