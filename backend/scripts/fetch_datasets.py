"""
Fetch open biomedical datasets for Odyssey-Dx V2:
  1. Orphanet phenotype frequencies (en_product4.xml)
  2. Orphanet age-of-onset & natural history (en_product9_ages.xml)
  3. 100 public GA4GH Phenopacket v2 JSON cases from monarch-initiative/phenopacket-store
"""

from __future__ import annotations

import json
import logging
import sys
import urllib.request
from pathlib import Path

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
EVAL_DATASET_DIR = BACKEND_DIR / "evals" / "dataset_100"

ORPHADATA_FILES = {
    "en_product4.xml": "https://www.orphadata.com/data/xml/en_product4.xml",
    "en_product9_ages.xml": "https://www.orphadata.com/data/xml/en_product9_ages.xml",
}

PHENOPACKET_TREE_URL = (
    "https://api.github.com/repos/monarch-initiative/phenopacket-store/git/trees/main?recursive=1"
)
PHENOPACKET_RAW_BASE = (
    "https://raw.githubusercontent.com/monarch-initiative/phenopacket-store/main/"
)


def download_file(url: str, dest: Path, timeout: int = 120) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1000:
        logger.info(f"Already exists ({dest.stat().st_size:,} bytes): {dest.name}")
        return
    logger.info(f"Downloading {url} -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": "Odyssey-Dx/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp, open(dest, "wb") as f:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            f.write(chunk)
    logger.info(f"Downloaded {dest.name} ({dest.stat().st_size:,} bytes)")


def fetch_phenopackets(limit: int = 100) -> int:
    EVAL_DATASET_DIR.mkdir(parents=True, exist_ok=True)
    existing = list(EVAL_DATASET_DIR.glob("*.json"))
    if len(existing) >= limit:
        logger.info(f"Already have {len(existing)} phenopacket cases in {EVAL_DATASET_DIR}")
        return len(existing)

    logger.info("Querying monarch-initiative/phenopacket-store tree...")
    req = urllib.request.Request(PHENOPACKET_TREE_URL, headers={"User-Agent": "Odyssey-Dx/2.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        tree = json.loads(resp.read().decode("utf-8"))

    # Select diverse phenopackets across different genes/cohorts (max 2 per folder for diversity)
    candidates: list[str] = []
    per_folder: dict[str, int] = {}
    for item in tree.get("tree", []):
        path = item.get("path", "")
        if (
            item.get("type") == "blob"
            and path.startswith("notebooks/")
            and path.endswith(".json")
            and "/phenopackets/" in path
        ):
            folder = path.split("/")[1] if len(path.split("/")) > 2 else "misc"
            if per_folder.get(folder, 0) < 2:
                candidates.append(path)
                per_folder[folder] = per_folder.get(folder, 0) + 1
        if len(candidates) >= limit * 2:
            break

    saved = len(existing)
    for rel_path in candidates:
        if saved >= limit:
            break
        filename = Path(rel_path).name
        dest = EVAL_DATASET_DIR / filename
        if dest.exists():
            continue
        url = PHENOPACKET_RAW_BASE + rel_path
        try:
            req_p = urllib.request.Request(url, headers={"User-Agent": "Odyssey-Dx/2.0"})
            with urllib.request.urlopen(req_p, timeout=20) as resp:
                raw = resp.read().decode("utf-8")
            pkt = json.loads(raw)
            # Ensure it has phenotypicFeatures and at least one disease diagnosis
            feats = pkt.get("phenotypicFeatures") or []
            interp = pkt.get("interpretations") or []
            diseases = pkt.get("diseases") or []
            has_dx = bool(diseases) or any(
                i.get("diagnosis", {}).get("disease", {}).get("id") for i in interp
            )
            if len(feats) >= 2 and has_dx:
                dest.write_text(json.dumps(pkt, indent=2), encoding="utf-8")
                saved += 1
                if saved % 20 == 0:
                    logger.info(f"  Saved {saved}/{limit} phenopacket cases...")
        except Exception as exc:
            logger.warning(f"Skipping {rel_path}: {exc}")

    logger.info(f"Phenopacket dataset ready: {saved} cases in {EVAL_DATASET_DIR}")
    return saved


def main() -> int:
    for fname, url in ORPHADATA_FILES.items():
        try:
            download_file(url, DATA_DIR / fname)
        except Exception as exc:
            logger.warning(f"Failed to download {fname}: {exc}")

    count = fetch_phenopackets(limit=100)
    return 0 if count > 0 else 1


if __name__ == "__main__":
    sys.exit(main())
