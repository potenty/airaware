"""Filesystem layout for the AirAware data foundation."""
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"

OBSERVATIONS_PATH = PROCESSED_DIR / "observations.parquet"
COUNTRIES_PATH = PROCESSED_DIR / "countries.parquet"
BOUNDARIES_PATH = PROCESSED_DIR / "boundaries.geojson"
NEIGHBORS_PATH = PROCESSED_DIR / "neighbors.json"
MANIFEST_PATH = PROCESSED_DIR / "manifest.json"
QUALITY_PATH = PROCESSED_DIR / "quality.json"
