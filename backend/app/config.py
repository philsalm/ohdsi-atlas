import os
from databricks.sdk import WorkspaceClient


def _is_app_mode() -> bool:
    return os.environ.get("DATABRICKS_APP_NAME") is not None


def get_token() -> str:
    client = WorkspaceClient()
    auth_header = client.config.authenticate()
    bearer = auth_header.get("Authorization", "")
    return bearer.replace("Bearer ", "").strip()


def get_host() -> str:
    host = os.environ.get("DATABRICKS_HOST", "")
    return host.replace("https://", "").rstrip("/")


class AppConfig:
    """Mutable session config — populated at runtime via /api/configure."""

    def __init__(self):
        self.cdm_catalog: str = ""
        self.cdm_schema: str = ""
        self.target_catalog: str = ""
        self.target_schema: str = ""
        self.warehouse_id: str = ""
        self.http_path: str = ""

    @property
    def cdm_database_schema(self) -> str:
        return f"{self.cdm_catalog}.{self.cdm_schema}"

    @property
    def target_database_schema(self) -> str:
        return f"{self.target_catalog}.{self.target_schema}"

    def is_configured(self) -> bool:
        return bool(self.cdm_catalog and self.cdm_schema and
                    self.target_catalog and self.target_schema and self.http_path)


# Single shared config instance
app_config = AppConfig()
