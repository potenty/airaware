"""Cached HTTP fetching with a retrieval log.

Every raw file is stored under data/raw/<source>/ alongside a sidecar
`<name>.meta.json` recording the URL, retrieval time (UTC) and SHA-256, so the
processed datasets can always be traced back to exactly what was downloaded.
"""
from __future__ import annotations

import hashlib
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

from airaware.config import RAW_DIR

USER_AGENT = "AirAware-data-pipeline/0.1 (research; open data ingestion)"


def _meta_path(path: Path) -> Path:
    return path.with_suffix(path.suffix + ".meta.json")


def fetch(url: str, dest: Path, *, refresh: bool = False, retries: int = 4, timeout: int = 120) -> Path:
    """Download `url` to `dest` unless a cached copy exists (or refresh=True)."""
    if dest.exists() and _meta_path(dest).exists() and not refresh:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            r = requests.get(url, timeout=timeout, headers={"User-Agent": USER_AGENT})
            r.raise_for_status()
            dest.write_bytes(r.content)
            _meta_path(dest).write_text(json.dumps({
                "url": url,
                "retrieved_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "sha256": hashlib.sha256(r.content).hexdigest(),
                "bytes": len(r.content),
            }, indent=2))
            return dest
        except Exception as e:  # noqa: BLE001 - retry any transport error
            last_err = e
            time.sleep(2 ** attempt)
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def read_meta(path: Path) -> dict:
    return json.loads(_meta_path(path).read_text())


def raw_path(source: str, name: str) -> Path:
    return RAW_DIR / source / name
