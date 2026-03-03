from fastapi import APIRouter, HTTPException
from databricks.sdk import WorkspaceClient
from ..database import execute_query
from ..config import app_config

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


class WarehouseInfo:
    def __init__(self, id, name, http_path, state):
        self.id = id
        self.name = name
        self.http_path = http_path
        self.state = state


@router.get("/warehouses")
def list_warehouses():
    try:
        client = WorkspaceClient()
        warehouses = []
        for wh in client.warehouses.list():
            warehouses.append({
                "id": wh.id,
                "name": wh.name,
                "http_path": f"/sql/1.0/warehouses/{wh.id}",
                "state": str(wh.state.value) if wh.state else None,
            })
        return warehouses
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/catalogs")
def list_catalogs():
    if not app_config.http_path:
        raise HTTPException(status_code=400, detail="Warehouse not configured.")
    try:
        rows = execute_query("SHOW CATALOGS")
        return [r.get("catalog", r.get("databaseName", list(r.values())[0])) for r in rows]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/schemas")
def list_schemas(catalog: str):
    if not app_config.http_path:
        raise HTTPException(status_code=400, detail="Warehouse not configured.")
    try:
        rows = execute_query(f"SHOW SCHEMAS IN `{catalog}`")
        return [r.get("databaseName", r.get("namespace", list(r.values())[0])) for r in rows]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
