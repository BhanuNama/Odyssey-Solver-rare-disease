"""
In-memory Ontology & Prior Knowledge Store for Odyssey-Dx V2.

Loads and caches:
  - hp.obo (HPO terms, synonyms, IS_A hierarchy, transitive ancestor sets)
  - phenotype.hpoa (disease-phenotype associations, frequencies, onset)
  - en_product4.xml (Orphanet clinical phenotype frequencies)
  - en_product9_ages.xml (Orphanet age-of-onset priors)
  - en_product6.xml & genes_to_disease.txt (causative disease-gene links)

Enables <30ms Resnik MICA, Bayesian Likelihood Ratio scoring, and Shannon
Information Gain calculations without Neo4j round-trip latency, while also
syncing seamlessly with Neo4j via ingest_ontology.py.
"""

from __future__ import annotations

import csv
import logging
import math
import pickle
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from typing import Any

from app.config import DATA_DIR, DEFAULT_FREQUENCY_PROB, FREQUENCY_PROBS
from app.schemas.phenopacket import HPO_ONSET_TO_BUCKET, normalize_onset_text

logger = logging.getLogger(__name__)

CACHE_VERSION = 2
CACHE_FILENAME = ".ontology_cache_v2.pkl"

ORPHANET_FREQ_MAP: dict[str, float] = {
    "obligate (100%)": 0.99,
    "obligate": 0.99,
    "very frequent (99-80%)": 0.89,
    "very frequent": 0.89,
    "frequent (79-30%)": 0.55,
    "frequent": 0.55,
    "occasional (29-5%)": 0.17,
    "occasional": 0.17,
    "very rare (<4-1%)": 0.04,
    "very rare": 0.04,
    "excluded (0%)": 0.01,
    "excluded": 0.01,
}

ORPHANET_AGE_MAP: dict[str, str] = {
    "antenatal": "congenital",
    "neonatal": "congenital",
    "congenital": "congenital",
    "infancy": "infancy",
    "childhood": "childhood",
    "adolescent": "adolescent",
    "young adult": "adult",
    "adult": "adult",
    "elderly": "adult",
}


def parse_frequency_value(raw: str) -> float:
    """Convert HPO/Orphanet frequency string (HP:004028x, '3/5', '75%', text) to float in [0.01, 0.99]."""
    if not raw:
        return DEFAULT_FREQUENCY_PROB
    val = raw.strip()
    if val in FREQUENCY_PROBS:
        return FREQUENCY_PROBS[val]
    low = val.lower()
    if low in ORPHANET_FREQ_MAP:
        return ORPHANET_FREQ_MAP[low]
    if low in FREQUENCY_PROBS:
        return FREQUENCY_PROBS[low]
    if "/" in val:
        try:
            num_s, den_s = val.split("/", 1)
            den = float(den_s)
            if den > 0:
                p = float(num_s) / den
                return max(0.01, min(0.99, p))
        except ValueError:
            pass
    if val.endswith("%"):
        try:
            p = float(val[:-1]) / 100.0
            return max(0.01, min(0.99, p))
        except ValueError:
            pass
    return DEFAULT_FREQUENCY_PROB


def parse_hp_obo(filepath: Path) -> tuple[dict[str, str], dict[str, list[str]], dict[str, set[str]], dict[str, str]]:
    """
    Parse hp.obo into:
      - hpo_names: hp_id -> primary name
      - hpo_synonyms: hp_id -> list of synonyms
      - parents: hp_id -> set of direct parent hp_ids
      - alt_ids: alt_hp_id -> canonical hp_id
    """
    hpo_names: dict[str, str] = {}
    hpo_synonyms: dict[str, list[str]] = {}
    parents: dict[str, set[str]] = defaultdict(set)
    alt_ids: dict[str, str] = {}

    current: dict[str, Any] | None = None
    with open(filepath, "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.strip()
            if line == "[Term]":
                current = {"id": "", "name": "", "synonyms": [], "parents": [], "alt_ids": [], "obsolete": False}
            elif line == "" and current is not None:
                hid = current["id"]
                if hid.startswith("HP:") and not current["obsolete"]:
                    hpo_names[hid] = current["name"]
                    hpo_synonyms[hid] = current["synonyms"]
                    for pid in current["parents"]:
                        parents[hid].add(pid)
                    for aid in current["alt_ids"]:
                        alt_ids[aid] = hid
                current = None
            elif current is not None:
                if line.startswith("id: "):
                    current["id"] = line[4:].strip()
                elif line.startswith("name: "):
                    current["name"] = line[6:].strip()
                elif line.startswith("synonym: "):
                    m = re.search(r'"([^"]*)"', line)
                    if m:
                        current["synonyms"].append(m.group(1))
                elif line.startswith("is_a: "):
                    pid = line[6:].split("!")[0].strip()
                    if pid.startswith("HP:"):
                        current["parents"].append(pid)
                elif line.startswith("alt_id: "):
                    aid = line[8:].strip()
                    if aid.startswith("HP:"):
                        current["alt_ids"].append(aid)
                elif line == "is_obsolete: true":
                    current["obsolete"] = True

    if current and current["id"].startswith("HP:") and not current["obsolete"]:
        hid = current["id"]
        hpo_names[hid] = current["name"]
        hpo_synonyms[hid] = current["synonyms"]
        for pid in current["parents"]:
            parents[hid].add(pid)
        for aid in current["alt_ids"]:
            alt_ids[aid] = hid

    return hpo_names, hpo_synonyms, dict(parents), alt_ids


def compute_ancestors(hpo_ids: list[str], parents: dict[str, set[str]]) -> dict[str, frozenset[str]]:
    """Precompute transitive IS_A* ancestor set (including self) for every HPO term."""
    memo: dict[str, frozenset[str]] = {}

    def _get(tid: str, visiting: set[str]) -> frozenset[str]:
        if tid in memo:
            return memo[tid]
        anc = {tid}
        for pid in parents.get(tid, ()):
            if pid not in visiting:
                visiting.add(pid)
                anc.update(_get(pid, visiting))
                visiting.remove(pid)
        res = frozenset(anc)
        memo[tid] = res
        return res

    for hid in hpo_ids:
        _get(hid, {hid})
    return memo


def parse_orphanet_product4(filepath: Path) -> tuple[dict[str, str], dict[str, dict[str, float]]]:
    """
    Parse Orphanet en_product4.xml (HPO frequencies per ORPHA disorder).

    Returns:
      - orpha_names: "ORPHA:..." -> disease name
      - orpha_freqs: "ORPHA:..." -> {hp_id: freq_prob}
    """
    orpha_names: dict[str, str] = {}
    orpha_freqs: dict[str, dict[str, float]] = defaultdict(dict)
    if not filepath.exists():
        return orpha_names, dict(orpha_freqs)

    # Stream-parse with iterparse to keep memory low on the ~48MB XML
    for event, elem in ET.iterparse(filepath, events=("end",)):
        if elem.tag == "Disorder":
            code_el = elem.find("OrphaCode")
            name_el = elem.find("Name")
            if code_el is not None and code_el.text:
                did = f"ORPHA:{code_el.text.strip()}"
                if name_el is not None and name_el.text:
                    orpha_names[did] = name_el.text.strip()
                for assoc in elem.findall(".//HPODisorderAssociation"):
                    hpo_id_el = assoc.find("./HPO/HPOId")
                    freq_name_el = assoc.find("./HPOFrequency/Name")
                    if hpo_id_el is not None and hpo_id_el.text:
                        hid = hpo_id_el.text.strip()
                        freq_str = freq_name_el.text.strip() if (freq_name_el is not None and freq_name_el.text) else ""
                        prob = parse_frequency_value(freq_str)
                        prev = orpha_freqs[did].get(hid)
                        if prev is None or prob > prev:
                            orpha_freqs[did][hid] = prob
            elem.clear()

    return orpha_names, dict(orpha_freqs)


def parse_orphanet_ages(filepath: Path) -> dict[str, set[str]]:
    """
    Parse Orphanet en_product9_ages.xml into normalized onset buckets per ORPHA disorder.
    """
    onsets: dict[str, set[str]] = defaultdict(set)
    if not filepath.exists():
        return {}

    for event, elem in ET.iterparse(filepath, events=("end",)):
        if elem.tag == "Disorder":
            code_el = elem.find("OrphaCode")
            if code_el is not None and code_el.text:
                did = f"ORPHA:{code_el.text.strip()}"
                for age_el in elem.findall(".//AverageAgeOfOnset/Name"):
                    if age_el.text:
                        raw = age_el.text.strip().lower()
                        if raw == "all ages":
                            onsets[did].update(["congenital", "infancy", "childhood", "adolescent", "adult"])
                        else:
                            bucket = ORPHANET_AGE_MAP.get(raw) or normalize_onset_text(raw)
                            if bucket:
                                onsets[did].add(bucket)
            elem.clear()

    return dict(onsets)


class OntologyKnowledgeStore:
    """
    Unified in-memory biomedical knowledge store backing Algorithms 1, 2, 3, and 4.
    """

    def __init__(
        self,
        hpo_names: dict[str, str],
        hpo_synonyms: dict[str, list[str]],
        alt_ids: dict[str, str],
        ancestors: dict[str, frozenset[str]],
        ic: dict[str, float],
        bg_prob: dict[str, float],
        disease_names: dict[str, str],
        disease_phenotypes: dict[str, dict[str, float]],
        disease_ancestors: dict[str, frozenset[str]],
        disease_genes: dict[str, list[str]],
        disease_onsets: dict[str, list[str]],
        ancestor_to_diseases: dict[str, list[str]],
    ) -> None:
        self.hpo_names = hpo_names
        self.hpo_synonyms = hpo_synonyms
        self.alt_ids = alt_ids
        self.ancestors = ancestors
        self.ic = ic
        self.bg_prob = bg_prob
        self.disease_names = disease_names
        self.disease_phenotypes = disease_phenotypes
        self.disease_ancestors = disease_ancestors
        self.disease_genes = disease_genes
        self.disease_onsets = disease_onsets
        self.ancestor_to_diseases = ancestor_to_diseases
        self.num_diseases = max(len(disease_names), 1)
        self.max_ic = max(ic.values(), default=10.0)

        # Build lightweight inverted word index for offline HPO phrase matching
        self._token_index: dict[str, list[str]] | None = None

    def canonicalize_hpo(self, hpo_id: str) -> str:
        hid = hpo_id.strip()
        return self.alt_ids.get(hid, hid)

    @staticmethod
    def _tokenize(text: str) -> set[str]:
        raw = re.findall(r"[a-z0-9]{3,}", text.lower())
        tokens: set[str] = set()
        for t in raw:
            tokens.add(t)
            if len(t) > 4 and t.endswith("s"):
                tokens.add(t[:-1])
        return tokens

    def _ensure_token_index(self) -> None:
        if self._token_index is not None:
            return
        idx: dict[str, list[str]] = defaultdict(list)
        for hid, name in self.hpo_names.items():
            tokens = self._tokenize(name)
            for syn in self.hpo_synonyms.get(hid, ()):
                tokens.update(self._tokenize(syn))
            for tok in tokens:
                idx[tok].append(hid)
        self._token_index = dict(idx)

    def search_hpo(self, phrase: str, limit: int = 3) -> list[dict[str, Any]]:
        """Fast local fulltext-like search over HPO names & synonyms (fallback when Neo4j is offline)."""
        clean = phrase.strip().lower()
        if not clean:
            return []
        clean_singular = clean[:-1] if len(clean) > 4 and clean.endswith("s") else clean
        # Exact label or synonym match first
        for hid, name in self.hpo_names.items():
            nl = name.lower()
            if nl == clean or nl == clean_singular:
                return [{"id": hid, "label": name, "score": 10.0}]

        self._ensure_token_index()
        assert self._token_index is not None
        q_tokens = self._tokenize(clean)
        if not q_tokens:
            return []

        counts: dict[str, int] = defaultdict(int)
        for tok in q_tokens:
            for hid in self._token_index.get(tok, ()):
                counts[hid] += 1

        scored: list[tuple[float, str]] = []
        for hid, hits in counts.items():
            if hits == 0:
                continue
            name = self.hpo_names[hid]
            name_tokens = self._tokenize(name)
            union_sz = max(len(q_tokens | name_tokens), 1)
            jaccard = hits / union_sz
            bonus = 0.5 if clean in name.lower() else 0.0
            scored.append((hits + jaccard + bonus, hid))

        scored.sort(reverse=True)
        return [
            {"id": hid, "label": self.hpo_names[hid], "score": round(sc, 3)}
            for sc, hid in scored[:limit]
        ]

    def verify_hpo_id(self, hpo_id: str) -> bool:
        cid = self.canonicalize_hpo(hpo_id)
        return cid in self.hpo_names

    def verify_disease_id(self, disease_id: str) -> bool:
        return disease_id.strip() in self.disease_names

    def disease_supports_hpo(self, disease_id: str, hpo_id: str) -> bool:
        """True if disease directly links to hpo_id or any descendant of hpo_id."""
        cid = self.canonicalize_hpo(hpo_id)
        phenos = self.disease_phenotypes.get(disease_id)
        if not phenos:
            return False
        if cid in phenos:
            return True
        return cid in self.disease_ancestors.get(disease_id, ())

    @classmethod
    def build_from_data_dir(cls, data_dir: Path = DATA_DIR, use_cache: bool = True) -> "OntologyKnowledgeStore":
        cache_path = data_dir / CACHE_FILENAME
        obo_path = data_dir / "hp.obo"
        hpoa_path = data_dir / "phenotype.hpoa"
        prod4_path = data_dir / "en_product4.xml"
        prod9_path = data_dir / "en_product9_ages.xml"
        prod6_path = data_dir / "en_product6.xml"
        genes_txt_path = data_dir / "genes_to_disease.txt"

        if use_cache and cache_path.exists():
            try:
                src_mtime = max(
                    p.stat().st_mtime
                    for p in (obo_path, hpoa_path, prod4_path, prod9_path, prod6_path, genes_txt_path)
                    if p.exists()
                )
                if cache_path.stat().st_mtime >= src_mtime:
                    with open(cache_path, "rb") as f:
                        payload = pickle.load(f)
                    if payload.get("version") == CACHE_VERSION:
                        logger.info(
                            f"Loaded ontology cache ({len(payload['disease_names']):,} diseases, "
                            f"{len(payload['hpo_names']):,} HPO terms)"
                        )
                        return cls(**{k: v for k, v in payload.items() if k != "version"})
            except Exception as exc:
                logger.warning(f"Cache reload failed, rebuilding store: {exc}")

        if not obo_path.exists() or not hpoa_path.exists():
            raise FileNotFoundError(
                f"Required ontology files missing in {data_dir} (need hp.obo and phenotype.hpoa)"
            )

        logger.info("Building OntologyKnowledgeStore from raw biomedical datasets...")
        hpo_names, hpo_synonyms, parents, alt_ids = parse_hp_obo(obo_path)
        ancestors = compute_ancestors(list(hpo_names.keys()), parents)

        disease_names: dict[str, str] = {}
        disease_phenotypes: dict[str, dict[str, float]] = defaultdict(dict)
        disease_onsets_set: dict[str, set[str]] = defaultdict(set)

        with open(hpoa_path, "r", encoding="utf-8") as f:
            reader = csv.reader(f, delimiter="\t")
            for row in reader:
                if not row or row[0].startswith("#") or len(row) < 4:
                    continue
                did = row[0].strip()
                dname = row[1].strip()
                qualifier = row[2].strip().upper()
                raw_hid = row[3].strip()
                onset_col = row[6].strip() if len(row) > 6 else ""
                freq_col = row[7].strip() if len(row) > 7 else ""

                if did not in disease_names:
                    disease_names[did] = dname

                if onset_col:
                    bucket = HPO_ONSET_TO_BUCKET.get(onset_col) or normalize_onset_text(onset_col)
                    if bucket:
                        disease_onsets_set[did].add(bucket)

                if qualifier == "NOT" or not raw_hid.startswith("HP:"):
                    continue

                hid = alt_ids.get(raw_hid, raw_hid)
                if hid not in hpo_names:
                    continue

                # Some onset terms appear as HPO annotations with aspect C/I
                if hid in HPO_ONSET_TO_BUCKET:
                    disease_onsets_set[did].add(HPO_ONSET_TO_BUCKET[hid])

                prob = parse_frequency_value(freq_col)
                prev = disease_phenotypes[did].get(hid)
                if prev is None or prob > prev:
                    disease_phenotypes[did][hid] = prob

        # Merge Orphanet en_product4.xml clinical frequencies
        orpha_names, orpha_freqs = parse_orphanet_product4(prod4_path)
        for did, name in orpha_names.items():
            if did not in disease_names:
                disease_names[did] = name
        for did, freq_dict in orpha_freqs.items():
            for raw_hid, prob in freq_dict.items():
                hid = alt_ids.get(raw_hid, raw_hid)
                if hid in hpo_names:
                    disease_phenotypes[did][hid] = prob

        # Merge Orphanet en_product9_ages.xml onset buckets
        orpha_ages = parse_orphanet_ages(prod9_path)
        for did, buckets in orpha_ages.items():
            disease_onsets_set[did].update(buckets)

        # Load genes (en_product6.xml + genes_to_disease.txt)
        gene_sets: dict[str, set[str]] = defaultdict(set)
        if genes_txt_path.exists():
            with open(genes_txt_path, "r", encoding="utf-8") as f:
                for line in f:
                    if line.startswith("#") or not line.strip():
                        continue
                    parts = line.strip().split("\t")
                    if len(parts) >= 4 and parts[0] != "ncbi_gene_id":
                        sym = parts[1].strip()
                        did = parts[3].strip()
                        if sym and did:
                            gene_sets[did].add(sym)

        if prod6_path.exists():
            for event, elem in ET.iterparse(prod6_path, events=("end",)):
                if elem.tag == "Disorder":
                    code_el = elem.find("OrphaCode")
                    if code_el is not None and code_el.text:
                        did = f"ORPHA:{code_el.text.strip()}"
                        for sym_el in elem.findall(".//DisorderGeneAssociation/Gene/Symbol"):
                            if sym_el.text:
                                gene_sets[did].add(sym_el.text.strip())
                    elem.clear()

        disease_genes = {did: sorted(syms) for did, syms in gene_sets.items()}
        disease_onsets = {did: sorted(b) for did, b in disease_onsets_set.items()}

        # Build disease transitive ancestor unions & IC(t)
        disease_ancestors: dict[str, frozenset[str]] = {}
        term_disease_count: dict[str, int] = defaultdict(int)
        ancestor_to_diseases: dict[str, list[str]] = defaultdict(list)

        active_diseases = {did: dict(pdict) for did, pdict in disease_phenotypes.items() if pdict}
        n_diseases = max(len(active_diseases), 1)

        for did, pdict in active_diseases.items():
            anc_union: set[str] = set()
            for hid in pdict:
                anc_union.update(ancestors.get(hid, (hid,)))
            disease_ancestors[did] = frozenset(anc_union)
            for aid in anc_union:
                term_disease_count[aid] += 1
                ancestor_to_diseases[aid].append(did)

        max_ic = -math.log(1.0 / n_diseases) if n_diseases > 1 else 10.0
        ic: dict[str, float] = {}
        bg_prob: dict[str, float] = {}
        for hid in hpo_names:
            cnt = term_disease_count.get(hid, 0)
            if cnt > 0:
                ic[hid] = round(-math.log(cnt / n_diseases), 5)
                bg_prob[hid] = max(0.001, min(0.95, cnt / n_diseases))
            else:
                ic[hid] = round(max_ic, 5)
                bg_prob[hid] = 0.001

        store = cls(
            hpo_names=hpo_names,
            hpo_synonyms=hpo_synonyms,
            alt_ids=alt_ids,
            ancestors=ancestors,
            ic=ic,
            bg_prob=bg_prob,
            disease_names=disease_names,
            disease_phenotypes=active_diseases,
            disease_ancestors=disease_ancestors,
            disease_genes=disease_genes,
            disease_onsets=disease_onsets,
            ancestor_to_diseases=dict(ancestor_to_diseases),
        )

        if use_cache:
            try:
                with open(cache_path, "wb") as f:
                    pickle.dump(
                        {
                            "version": CACHE_VERSION,
                            "hpo_names": hpo_names,
                            "hpo_synonyms": hpo_synonyms,
                            "alt_ids": alt_ids,
                            "ancestors": ancestors,
                            "ic": ic,
                            "bg_prob": bg_prob,
                            "disease_names": disease_names,
                            "disease_phenotypes": active_diseases,
                            "disease_ancestors": disease_ancestors,
                            "disease_genes": disease_genes,
                            "disease_onsets": disease_onsets,
                            "ancestor_to_diseases": dict(ancestor_to_diseases),
                        },
                        f,
                        protocol=pickle.HIGHEST_PROTOCOL,
                    )
                logger.info(f"Cached ontology store to {cache_path}")
            except Exception as exc:
                logger.warning(f"Could not write ontology cache: {exc}")

        return store


_GLOBAL_STORE: OntologyKnowledgeStore | None = None


def get_knowledge_store() -> OntologyKnowledgeStore:
    """Singleton accessor for the OntologyKnowledgeStore."""
    global _GLOBAL_STORE
    if _GLOBAL_STORE is None:
        _GLOBAL_STORE = OntologyKnowledgeStore.build_from_data_dir(DATA_DIR)
    return _GLOBAL_STORE
