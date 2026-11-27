"""
GA4GH Phenopacket v2 parser & exporter for Odyssey-Dx V2.

Supports importing official `.phenopacket.json` records into Odyssey-Dx
phenotypes + onset metadata + ground-truth diagnosis (for benchmarks), and
exporting Odyssey-Dx sessions back into valid GA4GH Phenopacket v2 JSON.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

# Standard HPO onset ontology IDs -> normalized Odyssey-Dx onset buckets
HPO_ONSET_TO_BUCKET: dict[str, str] = {
    "HP:0030674": "congenital",   # Antenatal onset
    "HP:0011460": "congenital",   # Embryonal onset
    "HP:0011461": "congenital",   # Fetal onset
    "HP:0003577": "congenital",   # Congenital onset
    "HP:0003623": "congenital",   # Neonatal onset
    "HP:0003593": "infancy",      # Infantile onset
    "HP:0011463": "childhood",    # Childhood onset
    "HP:0003621": "childhood",    # Juvenile onset
    "HP:0003622": "adolescent",   # Adolescent onset (if used)
    "HP:0011462": "adult",        # Young adult onset
    "HP:0003581": "adult",        # Adult onset
    "HP:0003596": "adult",        # Middle age onset
    "HP:0003584": "adult",        # Late onset
}

BUCKET_TO_HPO_ONSET: dict[str, tuple[str, str]] = {
    "congenital": ("HP:0003577", "Congenital onset"),
    "infancy": ("HP:0003593", "Infantile onset"),
    "childhood": ("HP:0011463", "Childhood onset"),
    "adolescent": ("HP:0003621", "Juvenile onset"),
    "adult": ("HP:0003581", "Adult onset"),
}


def normalize_onset_text(raw: str) -> str:
    """Normalize a free-text or HPO onset label/ID into one of the 5 onset buckets."""
    if not raw:
        return ""
    text = raw.strip()
    if text in HPO_ONSET_TO_BUCKET:
        return HPO_ONSET_TO_BUCKET[text]
    low = text.lower()
    if any(k in low for k in ("congenital", "neonatal", "antenatal", "fetal", "birth", "newborn")):
        return "congenital"
    if any(k in low for k in ("infan", "month", "toddler", "1 year", "1-year")):
        return "infancy"
    if any(k in low for k in ("child", "juvenile", "pediatric", "paediatric", "school")):
        return "childhood"
    if any(k in low for k in ("adolescen", "teen")):
        return "adolescent"
    if any(k in low for k in ("adult", "middle age", "late onset", "elderly")):
        return "adult"
    return ""


def _parse_iso8601_years(iso_str: str) -> float | None:
    """Parse GA4GH ISO-8601 duration like 'P6Y', 'P18M', 'P10D' into years."""
    if not iso_str or not iso_str.startswith("P"):
        return None
    val = iso_str[1:]
    try:
        if val.endswith("Y"):
            return float(val[:-1])
        if val.endswith("M"):
            return float(val[:-1]) / 12.0
        if val.endswith("W"):
            return float(val[:-1]) / 52.0
        if val.endswith("D"):
            return float(val[:-1]) / 365.0
    except ValueError:
        return None
    return None


def _years_to_bucket(years: float | None) -> str:
    if years is None:
        return ""
    if years < 0.1:
        return "congenital"
    if years < 2.0:
        return "infancy"
    if years < 13.0:
        return "childhood"
    if years < 18.0:
        return "adolescent"
    return "adult"


def _extract_onset_from_element(elem: dict[str, Any] | None) -> tuple[str, str]:
    """Return (display_label, normalized_bucket) from a GA4GH TimeElement."""
    if not elem or not isinstance(elem, dict):
        return "", ""
    ontology_class = elem.get("ontologyClass")
    if isinstance(ontology_class, dict):
        oid = ontology_class.get("id", "")
        olabel = ontology_class.get("label", oid)
        bucket = HPO_ONSET_TO_BUCKET.get(oid) or normalize_onset_text(olabel)
        return olabel, bucket
    age = elem.get("age")
    if isinstance(age, dict) and age.get("iso8601duration"):
        iso = age["iso8601duration"]
        return iso, _years_to_bucket(_parse_iso8601_years(iso))
    age_range = elem.get("ageRange")
    if isinstance(age_range, dict):
        start_iso = age_range.get("start", {}).get("iso8601duration", "")
        if start_iso:
            return start_iso, _years_to_bucket(_parse_iso8601_years(start_iso))
    return "", ""


def parse_phenopacket(pkt: dict[str, Any]) -> dict[str, Any]:
    """
    Parse a GA4GH Phenopacket v2 (or v1) JSON dict into Odyssey-Dx structures.

    Returns:
      {
        "id": str,
        "phenotypes": list[dict],   # GroundedPhenotype dicts
        "present_ids": list[str],
        "absent_ids": list[str],
        "onset_bucket": str,
        "summary_text": str,
        "ground_truth_diseases": list[str],  # e.g. ["OMIM:310200", "ORPHA:98896"]
        "ground_truth_genes": list[str],
      }
    """
    case_id = str(pkt.get("id") or "phenopacket-case")
    phenotypes: list[dict[str, Any]] = []
    present_ids: list[str] = []
    absent_ids: list[str] = []
    onset_buckets: list[str] = []

    for feat in pkt.get("phenotypicFeatures") or []:
        ftype = feat.get("type") or {}
        hpo_id = (ftype.get("id") or "").strip()
        if not hpo_id.startswith("HP:"):
            continue
        label = (ftype.get("label") or hpo_id).strip()
        negated = bool(feat.get("excluded", False))
        onset_label, onset_bucket = _extract_onset_from_element(feat.get("onset"))
        if onset_bucket:
            onset_buckets.append(onset_bucket)

        phenotypes.append({
            "text": label,
            "hpo_id": hpo_id,
            "hpo_label": label,
            "negated": negated,
            "onset": onset_label,
            "onset_bucket": onset_bucket,
            "system": "genetics",
        })
        if negated:
            if hpo_id not in absent_ids:
                absent_ids.append(hpo_id)
        else:
            if hpo_id not in present_ids:
                present_ids.append(hpo_id)

    # Check subject age or disease onset if feature onset was empty
    patient_onset = onset_buckets[0] if onset_buckets else ""
    if not patient_onset:
        for d in pkt.get("diseases") or []:
            _, b = _extract_onset_from_element(d.get("onset"))
            if b:
                patient_onset = b
                break
    if not patient_onset:
        subj = pkt.get("subject") or {}
        _, b = _extract_onset_from_element(subj.get("timeAtLastEncounter"))
        if b:
            patient_onset = b

    # Extract ground truth diseases and genes (for evals / display)
    gt_diseases: list[str] = []
    gt_genes: list[str] = []

    for d in pkt.get("diseases") or []:
        term = d.get("term") or {}
        did = (term.get("id") or "").strip()
        if did and did not in gt_diseases:
            gt_diseases.append(did)

    for interp in pkt.get("interpretations") or []:
        diag = interp.get("diagnosis") or {}
        disease = diag.get("disease") or {}
        did = (disease.get("id") or "").strip()
        if did and did not in gt_diseases:
            gt_diseases.append(did)
        for gi in diag.get("genomicInterpretations") or []:
            vinterp = gi.get("variantInterpretation") or {}
            vdesc = vinterp.get("variationDescriptor") or {}
            gene_ctx = vdesc.get("geneContext") or {}
            sym = (gene_ctx.get("symbol") or "").strip()
            if sym and sym not in gt_genes:
                gt_genes.append(sym)
            # Also handle geneDescriptor in some phenopackets
            gdesc = gi.get("geneDescriptor") or {}
            sym2 = (gdesc.get("symbol") or "").strip()
            if sym2 and sym2 not in gt_genes:
                gt_genes.append(sym2)

    # Build readable clinical summary text from phenopacket
    pos_labels = [p["hpo_label"] for p in phenotypes if not p["negated"]]
    neg_labels = [p["hpo_label"] for p in phenotypes if p["negated"]]
    parts = [f"Phenopacket {case_id}."]
    if patient_onset:
        parts.append(f"Onset: {patient_onset}.")
    if pos_labels:
        parts.append("Present features: " + ", ".join(pos_labels) + ".")
    if neg_labels:
        parts.append("Excluded features: " + ", ".join(neg_labels) + ".")

    return {
        "id": case_id,
        "phenotypes": phenotypes,
        "present_ids": present_ids,
        "absent_ids": absent_ids,
        "onset_bucket": patient_onset,
        "summary_text": " ".join(parts),
        "ground_truth_diseases": gt_diseases,
        "ground_truth_genes": gt_genes,
    }


def export_phenopacket(
    case_id: str,
    phenotypes: list[dict[str, Any]],
    ranking: list[dict[str, Any]] | None = None,
    onset_bucket: str = "",
) -> dict[str, Any]:
    """Export Odyssey-Dx findings and top candidate diagnoses as GA4GH Phenopacket v2 JSON."""
    features = []
    for p in phenotypes:
        feat: dict[str, Any] = {
            "type": {
                "id": p.get("hpo_id", ""),
                "label": p.get("hpo_label") or p.get("text") or p.get("hpo_id", ""),
            },
            "excluded": bool(p.get("negated", False)),
        }
        ob = p.get("onset_bucket") or onset_bucket
        if ob in BUCKET_TO_HPO_ONSET:
            oid, olabel = BUCKET_TO_HPO_ONSET[ob]
            feat["onset"] = {"ontologyClass": {"id": oid, "label": olabel}}
        features.append(feat)

    interpretations = []
    if ranking:
        top = ranking[0]
        genomic = [
            {
                "subjectOrBiosampleId": case_id,
                "interpretationStatus": "CANDIDATE",
                "geneDescriptor": {"valueId": g, "symbol": g},
            }
            for g in (top.get("genes") or [])
        ]
        interpretations.append({
            "id": f"{case_id}-interp-1",
            "progressStatus": "IN_PROGRESS",
            "diagnosis": {
                "disease": {
                    "id": top.get("id", ""),
                    "label": top.get("name", ""),
                },
                "genomicInterpretations": genomic,
            },
        })

    return {
        "id": case_id,
        "subject": {"id": f"subject-{case_id}"},
        "phenotypicFeatures": features,
        "interpretations": interpretations,
        "metaData": {
            "created": datetime.now(timezone.utc).isoformat(),
            "createdBy": "Odyssey-Dx V2",
            "phenopacketSchemaVersion": "2.0",
            "resources": [
                {
                    "id": "hp",
                    "name": "Human Phenotype Ontology",
                    "url": "http://purl.obolibrary.org/obo/hp.obo",
                    "version": "2026-09",
                    "namespacePrefix": "HP",
                    "iriPrefix": "http://purl.obolibrary.org/obo/HP_",
                }
            ],
        },
    }
