import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.config import app_config
from app.routes import workspace, atlas_tables, vocabulary, concept_sets, definitions, generation, results

app = FastAPI(title="OHDSI Atlas", version="0.1.0")

# Register API routers
app.include_router(workspace.router)
app.include_router(atlas_tables.router)
app.include_router(vocabulary.router)
app.include_router(concept_sets.router)
app.include_router(definitions.router)
app.include_router(generation.router)
app.include_router(results.router)


# --- Configure endpoint ---

class ConfigureRequest(BaseModel):
    cdm_catalog: str
    cdm_schema: str
    target_catalog: str
    target_schema: str
    warehouse_id: str
    http_path: str


@app.post("/api/configure")
def configure(req: ConfigureRequest):
    app_config.cdm_catalog = req.cdm_catalog
    app_config.cdm_schema = req.cdm_schema
    app_config.target_catalog = req.target_catalog
    app_config.target_schema = req.target_schema
    app_config.warehouse_id = req.warehouse_id
    app_config.http_path = req.http_path
    return {"status": "ok", "message": "Configuration saved."}


@app.get("/api/configure")
def get_configure():
    return {
        "cdm_catalog": app_config.cdm_catalog,
        "cdm_schema": app_config.cdm_schema,
        "target_catalog": app_config.target_catalog,
        "target_schema": app_config.target_schema,
        "warehouse_id": app_config.warehouse_id,
        "http_path": app_config.http_path,
        "is_configured": app_config.is_configured(),
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


# --- Serve React SPA ---
STATIC_DIR = Path(__file__).parent / "static"

if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        index = STATIC_DIR / "index.html"
        if index.exists():
            return FileResponse(str(index))
        raise HTTPException(status_code=404, detail="Frontend not built")
