from pathlib import Path
import sys

backend_directory = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(backend_directory))

from app.main import app

__all__ = ["app"]
