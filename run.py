"""Entry point for Databricks Apps deployment.

Adds the backend directory to Python's path so that imports like
'from app.config import ...' resolve correctly when uvicorn runs
from the project root.
"""
import sys
import os

backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
sys.path.insert(0, backend_dir)

from backend.main import app  # noqa: E402, F401
