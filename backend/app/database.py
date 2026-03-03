from contextlib import contextmanager
from databricks import sql as dbsql
from .config import get_host, get_token, app_config


@contextmanager
def get_connection():
    """Open a Databricks SQL connection using the current app config."""
    host = get_host()
    token = get_token()
    http_path = app_config.http_path

    conn = dbsql.connect(
        server_hostname=host,
        http_path=http_path,
        access_token=token,
    )
    try:
        yield conn
    finally:
        conn.close()


def execute_query(sql: str, params=None) -> list[dict]:
    """Run a SELECT and return rows as a list of dicts."""
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(sql, params or [])
            cols = [d[0] for d in cursor.description] if cursor.description else []
            rows = cursor.fetchall()
            return [dict(zip(cols, row)) for row in rows]


def execute_statement(sql: str, params=None) -> None:
    """Run a DDL/DML statement with no return value."""
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(sql, params or [])
