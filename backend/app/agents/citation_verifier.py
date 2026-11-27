"""
Algorithm 4 (Part B): Deterministic Citation Verifier.

Extracts all HP:*, ORPHA:*, OMIM:*, and PMID:* citations produced by
specialists and verifies them deterministically against:
  1. OntologyKnowledgeStore / Neo4j (HP, ORPHA, OMIM existence & disease-phenotype link)
  2. Live NCBI E-Utilities esummary API (PMID existence & title lookup, cached)

Unverified or fabricated citations are stripped/flagged before CMO synthesis.
"""

from __future__ import annotations

import logging
import re
from typing import Any

import httpx

from app.config import NCBI_API_KEY, NCBI_EMAIL
from app.graph.knowledge_store import OntologyKnowledgeStore, get_knowledge_store

logger = logging.getLogger(__name__)

HP_RE = re.compile(r"\bHP:\d{7}\b")
DISEASE_RE = re.compile(r"\b(?:ORPHA|OMIM):\d+\b")
PMID_RE = re.compile(r"\bPMID:\s*(\d+)\b", re.IGNORECASE)

NCBI_ESUMMARY_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
_PMID_CACHE: dict[str, dict[str, Any]] = {}


def verify_pmids_ncbi(pmids: list[str], timeout: float = 5.0) -> dict[str, dict[str, Any]]:
    """
    Verify PubMed IDs against NCBI E-Utilities esummary.

    Returns dict mapping pmid -> {"verified": bool, "status": str, "title": str}
    """
    results: dict[str, dict[str, Any]] = {}
    to_fetch: list[str] = []

    for raw in pmids:
        pid = str(raw).replace("PMID:", "").strip()
        if not pid.isdigit():
            results[pid] = {"verified": False, "status": "invalid_format", "title": ""}
            continue
        if pid in _PMID_CACHE:
            results[pid] = _PMID_CACHE[pid]
        elif pid not in to_fetch:
            to_fetch.append(pid)

    if not to_fetch:
        return results

    params: dict[str, str] = {
        "db": "pubmed",
        "id": ",".join(to_fetch),
        "retmode": "json",
        "email": NCBI_EMAIL,
    }
    if NCBI_API_KEY:
        params["api_key"] = NCBI_API_KEY

    try:
        resp = httpx.get(NCBI_ESUMMARY_URL, params=params, timeout=timeout)
        resp.raise_for_status()
        payload = resp.json().get("result", {})
        for pid in to_fetch:
            entry = payload.get(pid)
            if isinstance(entry, dict) and entry.get("title") and "error" not in entry:
                info = {
                    "verified": True,
                    "status": "verified_ncbi",
                    "title": str(entry["title"]),
                    "pubdate": str(entry.get("pubdate", "")),
                }
            else:
                info = {"verified": False, "status": "not_found_ncbi", "title": ""}
            _PMID_CACHE[pid] = info
            results[pid] = info
    except Exception as exc:
        logger.warning(f"NCBI E-Utilities unreachable ({exc}); marking {len(to_fetch)} PMIDs unverified_offline")
        for pid in to_fetch:
            results[pid] = {"verified": False, "status": "unverified_offline", "title": ""}

    return results


def verify_all_citations(
    opinions: list[dict[str, Any]],
    annotations: dict[str, list[dict[str, Any]]],
    candidates: list[dict[str, Any]] | None = None,
    store: OntologyKnowledgeStore | None = None,
    driver: Any = None,
    check_ncbi: bool = True,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    Deterministically validate HP:*, ORPHA:*, OMIM:*, and PMID:* citations across
    all specialist assessments.

    Returns:
      (cleaned_opinions, citation_report)
    """
    if store is None:
        store = get_knowledge_store()
    candidates = candidates or []

    # Collect all PMIDs across opinions so we can batch-query NCBI once
    all_pmids: list[str] = []
    for op in opinions:
        for a in op.get("assessments", []):
            for p in a.get("cited_pmids", []) or []:
                clean_p = str(p).replace("PMID:", "").strip()
                if clean_p:
                    all_pmids.append(clean_p)
            for m in PMID_RE.findall(a.get("rationale", "")):
                all_pmids.append(m)

    pmid_status = verify_pmids_ncbi(list(dict.fromkeys(all_pmids))) if (check_ncbi and all_pmids) else {}

    # Optional Neo4j check for HPO codes when driver is live
    neo4j_hpo_valid: set[str] | None = None
    if driver is not None:
        try:
            all_hp = {
                c
                for op in opinions
                for a in op.get("assessments", [])
                for c in (a.get("cited_hpo_codes") or []) + HP_RE.findall(a.get("rationale", ""))
            }
            if all_hp:
                with driver.session() as session:
                    rows = session.run(
                        "UNWIND $ids AS hid MATCH (p:Phenotype {id: hid}) RETURN p.id AS id",
                        ids=list(all_hp),
                    ).data()
                    neo4j_hpo_valid = {r["id"] for r in rows}
        except Exception:
            neo4j_hpo_valid = None

    total_checked = 0
    verified_count = 0
    stripped_count = 0
    flagged_claims: list[dict[str, Any]] = []
    verified_citations: list[dict[str, Any]] = []
    cleaned_opinions: list[dict[str, Any]] = []

    cand_map = {c["id"]: c for c in candidates}

    for op in opinions:
        cleaned_assessments: list[dict[str, Any]] = []
        for a in op.get("assessments", []):
            raw_did = str(a.get("disease_id", "")).strip()
            canonical_did = raw_did
            if canonical_did not in annotations and canonical_did not in cand_map:
                for c in candidates:
                    cid = c.get("id", "")
                    cname = c.get("name", "").lower()
                    if raw_did.lower() == cid.lower() or (len(raw_did) >= 5 and raw_did.lower() in cname):
                        canonical_did = cid
                        break

            # Verify disease ID
            if canonical_did:
                total_checked += 1
                if store.verify_disease_id(canonical_did) or canonical_did in annotations:
                    verified_count += 1
                else:
                    stripped_count += 1
                    flagged_claims.append({
                        "type": "disease_id",
                        "value": raw_did,
                        "system": op.get("system", "unknown"),
                        "reason": "Unknown disease identifier not present in ontology",
                    })

            # Valid HPO set from disease annotations + transitive OntologyKnowledgeStore check
            ann_codes = {ann.get("hpo_id", "") for ann in annotations.get(canonical_did, [])}
            valid_cited_hpo: list[str] = []
            for hpo_code in a.get("cited_hpo_codes", []) or []:
                cid = store.canonicalize_hpo(hpo_code)
                total_checked += 1
                exists_in_hpo = store.verify_hpo_id(cid) and (
                    neo4j_hpo_valid is None or cid in neo4j_hpo_valid
                )
                linked = cid in ann_codes or store.disease_supports_hpo(canonical_did, cid)
                if exists_in_hpo and linked:
                    verified_count += 1
                    if cid not in valid_cited_hpo:
                        valid_cited_hpo.append(cid)
                    verified_citations.append({
                        "type": "HPO",
                        "id": cid,
                        "label": store.hpo_names.get(cid, cid),
                        "disease_id": canonical_did,
                        "verified": True,
                    })
                else:
                    stripped_count += 1
                    flagged_claims.append({
                        "type": "HPO",
                        "value": hpo_code,
                        "disease_id": canonical_did,
                        "system": op.get("system", "unknown"),
                        "reason": "HPO term not linked to candidate disease in knowledge graph",
                    })

            # Verify inline HP:* and PMID:* references inside rationale
            rationale = str(a.get("rationale", ""))
            for inline_hp in HP_RE.findall(rationale):
                cid = store.canonicalize_hpo(inline_hp)
                if not store.verify_hpo_id(cid):
                    total_checked += 1
                    stripped_count += 1
                    rationale = rationale.replace(inline_hp, f"[UNVERIFIED:{inline_hp}]")
                    flagged_claims.append({
                        "type": "HPO_INLINE",
                        "value": inline_hp,
                        "disease_id": canonical_did,
                        "reason": "Non-existent HPO ID stripped from rationale",
                    })

            verified_pmids: list[str] = []
            raw_pmids = list(a.get("cited_pmids", []) or []) + PMID_RE.findall(rationale)
            for raw_pid in dict.fromkeys(str(x).replace("PMID:", "").strip() for x in raw_pmids if x):
                total_checked += 1
                info = pmid_status.get(raw_pid, {"verified": False, "status": "unchecked", "title": ""})
                if info["verified"]:
                    verified_count += 1
                    verified_pmids.append(f"PMID:{raw_pid}")
                    verified_citations.append({
                        "type": "PMID",
                        "id": f"PMID:{raw_pid}",
                        "label": info.get("title", ""),
                        "disease_id": canonical_did,
                        "verified": True,
                    })
                elif info["status"] == "not_found_ncbi":
                    stripped_count += 1
                    rationale = re.sub(
                        rf"\bPMID:\s*{re.escape(raw_pid)}\b",
                        f"[UNVERIFIED PMID:{raw_pid}]",
                        rationale,
                        flags=re.IGNORECASE,
                    )
                    flagged_claims.append({
                        "type": "PMID",
                        "value": f"PMID:{raw_pid}",
                        "disease_id": canonical_did,
                        "reason": "PMID does not exist in NCBI PubMed",
                    })
                else:
                    # Offline / unchecked — flag transparently without claiming verified
                    flagged_claims.append({
                        "type": "PMID",
                        "value": f"PMID:{raw_pid}",
                        "disease_id": canonical_did,
                        "reason": f"PMID verification status: {info['status']}",
                    })

            cleaned_assessments.append({
                **a,
                "disease_id": canonical_did,
                "rationale": rationale,
                "cited_hpo_codes": valid_cited_hpo,
                "cited_pmids": verified_pmids,
            })

        cleaned_opinions.append({**op, "assessments": cleaned_assessments})

    grounding_rate = round(verified_count / total_checked, 4) if total_checked > 0 else 1.0
    report = {
        "total_checked": total_checked,
        "verified_count": verified_count,
        "stripped_count": stripped_count,
        "grounding_rate": grounding_rate,
        "verified_citations": verified_citations[:30],
        "flagged_claims": flagged_claims[:20],
    }
    return cleaned_opinions, report
