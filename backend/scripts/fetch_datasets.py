"""
Fetch all open biomedical datasets required by Odyssey-Dx V2:
  1. Human Phenotype Ontology hierarchy & terms (hp.obo)
  2. HPO disease annotations (phenotype.hpoa)
  3. HPO disease-to-gene links (genes_to_disease.txt)
  4. Orphanet phenotype frequencies (en_product4.xml)
  5. Orphanet disease-to-gene mappings (en_product6.xml)
  6. Orphanet age-of-onset & natural history priors (en_product9_ages.xml)
  7. 100 public GA4GH Phenopacket v2 JSON cases (already committed in evals/dataset_100)

Usage:
  cd backend
  python scripts/fetch_datasets.py [--build-cache]
"""

from __future__ import annotations

import argparse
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

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

ONTOLOGY_FILES: dict[str, str] = {
    "hp.obo": "https://purl.obolibrary.org/obo/hp.obo",
    "phenotype.hpoa": "https://purl.obolibrary.org/obo/hp/hpoa/phenotype.hpoa",
    "genes_to_disease.txt": "https://purl.obolibrary.org/obo/hp/hpoa/genes_to_disease.txt",
    "en_product4.xml": "https://www.orphadata.com/data/xml/en_product4.xml",
    "en_product6.xml": "https://www.orphadata.com/data/xml/en_product6.xml",
    "en_product9_ages.xml": "https://www.orphadata.com/data/xml/en_product9_ages.xml",
}

PHENOPACKET_TREE_URL = (
    "https://api.github.com/repos/monarch-initiative/phenopacket-store/git/trees/main?recursive=1"
)
PHENOPACKET_RAW_BASE = (
    "https://raw.githubusercontent.com/monarch-initiative/phenopacket-store/main/"
)


def download_file(url: str, dest: Path, timeout: int = 180) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1000:
        logger.info(f"Already exists ({dest.stat().st_size:,} bytes): {dest.name}")
        return
    logger.info(f"Downloading {url} -> {dest}")
    tmp_dest = dest.with_suffix(dest.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "Odyssey-Dx/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp_dest, "wb") as f:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            f.write(chunk)
    tmp_dest.replace(dest)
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

    # Select diverse phenopackets across different genes/cohorts (max 2 per folder)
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
    parser = argparse.ArgumentParser(description="Fetch Odyssey-Dx V2 biomedical datasets.")
    parser.add_argument(
        "--build-cache",
        action="store_true",
        help="Also pre-build backend/data/.ontology_cache_v2.pkl for sub-second API startup.",
    )
    args = parser.parse_args()

    failed: list[str] = []
    for fname, url in ONTOLOGY_FILES.items():
        try:
            download_file(url, DATA_DIR / fname)
        except Exception as exc:
            logger.error(f"Failed to download {fname}: {exc}")
            failed.append(fname)

    if failed:
        logger.error(f"Missing required ontology files: {', '.join(failed)}")
        return 1

    try:
        fetch_phenopackets(limit=100)
    except Exception as exc:
        logger.warning(f"Phenopacket check skipped ({exc})")

    if args.build_cache:
        from app.graph.knowledge_store import get_knowledge_store

        store = get_knowledge_store()
        logger.info(
            f"Pre-built OntologyKnowledgeStore cache: "
            f"{store.num_diseases:,} diseases, {len(store.hpo_names):,} HPO terms"
        )

    return 0


if __name__ == "__main__":
    sys.exit(main())
