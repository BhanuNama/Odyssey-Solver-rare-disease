"""
Four zero-login anonymized clinical vignettes + GA4GH Phenopacket payloads
for instant recruiter / clinician testing in Odyssey-Dx V2.
"""

from __future__ import annotations

from typing import Any

CLINICAL_VIGNETTES: list[dict[str, Any]] = [
    {
        "id": "vignette-dmd",
        "title": "6yo Boy · Progressive Proximal Weakness & High CK",
        "subtitle": "Neuromuscular · Childhood Onset",
        "expected_hint": "Duchenne / Becker Muscular Dystrophy (DMD)",
        "onset_bucket": "childhood",
        "notes": (
            "6-year-old boy. Progressive proximal muscle weakness since age 3, "
            "markedly elevated serum creatine kinase (CK 14,500 U/L), calf pseudohypertrophy, "
            "Gowers sign, delayed speech and language development, and bilateral sensorineural hearing loss. "
            "No seizures. Normal cardiac echocardiogram at this time. "
            "Family history: maternal uncle had similar symptoms and became wheelchair-bound by age 12."
        ),
        "phenotypes": [
            {"hpo_id": "HP:0003701", "hpo_label": "Proximal muscle weakness", "negated": False, "onset": "age 3", "onset_bucket": "childhood", "system": "musculoskeletal"},
            {"hpo_id": "HP:0003236", "hpo_label": "Elevated circulating creatine kinase concentration", "negated": False, "onset": "age 6", "onset_bucket": "childhood", "system": "metabolic"},
            {"hpo_id": "HP:0003707", "hpo_label": "Calf muscle pseudohypertrophy", "negated": False, "onset": "age 5", "onset_bucket": "childhood", "system": "musculoskeletal"},
            {"hpo_id": "HP:0003391", "hpo_label": "Gowers sign", "negated": False, "onset": "age 5", "onset_bucket": "childhood", "system": "musculoskeletal"},
            {"hpo_id": "HP:0000750", "hpo_label": "Delayed speech and language development", "negated": False, "onset": "age 3", "onset_bucket": "childhood", "system": "neurology"},
            {"hpo_id": "HP:0001250", "hpo_label": "Seizure", "negated": True, "onset": "", "onset_bucket": "childhood", "system": "neurology"},
        ],
    },
    {
        "id": "vignette-marfan",
        "title": "14yo Adolescent · Tall Stature, Lens Subluxation & Aortic Root Dilation",
        "subtitle": "Connective Tissue · Adolescent Onset",
        "expected_hint": "Marfan Syndrome (FBN1)",
        "onset_bucket": "adolescent",
        "notes": (
            "14-year-old adolescent presenting with tall stature, arachnodactyly, "
            "pectus excavatum, joint hypermobility, bilateral ectopia lentis (lens subluxation), "
            "and progressive aortic root dilatation on echocardiography. "
            "No intellectual disability. No sensorineural hearing loss."
        ),
        "phenotypes": [
            {"hpo_id": "HP:0000098", "hpo_label": "Tall stature", "negated": False, "onset": "childhood", "onset_bucket": "adolescent", "system": "musculoskeletal"},
            {"hpo_id": "HP:0001166", "hpo_label": "Arachnodactyly", "negated": False, "onset": "childhood", "onset_bucket": "adolescent", "system": "musculoskeletal"},
            {"hpo_id": "HP:0000767", "hpo_label": "Pectus excavatum", "negated": False, "onset": "childhood", "onset_bucket": "adolescent", "system": "musculoskeletal"},
            {"hpo_id": "HP:0001382", "hpo_label": "Joint hypermobility", "negated": False, "onset": "childhood", "onset_bucket": "adolescent", "system": "musculoskeletal"},
            {"hpo_id": "HP:0001083", "hpo_label": "Ectopia lentis", "negated": False, "onset": "age 12", "onset_bucket": "adolescent", "system": "sensory"},
            {"hpo_id": "HP:0002616", "hpo_label": "Aortic root aneurysm", "negated": False, "onset": "age 14", "onset_bucket": "adolescent", "system": "cardiology"},
            {"hpo_id": "HP:0001249", "hpo_label": "Intellectual disability", "negated": True, "onset": "", "onset_bucket": "adolescent", "system": "neurology"},
        ],
    },
    {
        "id": "vignette-pompe",
        "title": "4mo Infant · Generalized Hypotonia, Cardiomegaly & Macroglossia",
        "subtitle": "Metabolic Lysosomal · Infancy Onset",
        "expected_hint": "Infantile Pompe Disease / GSD II (GAA)",
        "onset_bucket": "infancy",
        "notes": (
            "4-month-old infant with severe generalized hypotonia ('floppy infant'), "
            "feeding difficulties, hepatomegaly, macroglossia, and marked hypertrophic cardiomyopathy "
            "with cardiomegaly on chest X-ray and shortened PR interval on ECG. "
            "Elevated serum creatine kinase. No seizures."
        ),
        "phenotypes": [
            {"hpo_id": "HP:0001252", "hpo_label": "Hypotonia", "negated": False, "onset": "age 2 months", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0001640", "hpo_label": "Cardiomegaly", "negated": False, "onset": "age 3 months", "onset_bucket": "infancy", "system": "cardiology"},
            {"hpo_id": "HP:0001639", "hpo_label": "Hypertrophic cardiomyopathy", "negated": False, "onset": "age 3 months", "onset_bucket": "infancy", "system": "cardiology"},
            {"hpo_id": "HP:0002240", "hpo_label": "Hepatomegaly", "negated": False, "onset": "age 4 months", "onset_bucket": "infancy", "system": "metabolic"},
            {"hpo_id": "HP:0000158", "hpo_label": "Macroglossia", "negated": False, "onset": "age 3 months", "onset_bucket": "infancy", "system": "musculoskeletal"},
            {"hpo_id": "HP:0011968", "hpo_label": "Feeding difficulties", "negated": False, "onset": "age 2 months", "onset_bucket": "infancy", "system": "metabolic"},
            {"hpo_id": "HP:0001250", "hpo_label": "Seizure", "negated": True, "onset": "", "onset_bucket": "infancy", "system": "neurology"},
        ],
    },
    {
        "id": "vignette-rett",
        "title": "3yo Girl · Developmental Regression, Hand Stereotypies & Acquired Microcephaly",
        "subtitle": "Neurodevelopmental · Infancy/Childhood Onset",
        "expected_hint": "Rett Syndrome (MECP2)",
        "onset_bucket": "infancy",
        "notes": (
            "3-year-old girl who met early milestones until 12 months, followed by rapid developmental regression, "
            "loss of purposeful hand skills, repetitive midline hand-wringing stereotypies, "
            "acquired microcephaly, gait ataxia, and episodic hyperventilation. "
            "No hepatomegaly or cardiomegaly."
        ),
        "phenotypes": [
            {"hpo_id": "HP:0002376", "hpo_label": "Developmental regression", "negated": False, "onset": "14 months", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0000733", "hpo_label": "Stereotypy", "negated": False, "onset": "18 months", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0005484", "hpo_label": "Secondary microcephaly", "negated": False, "onset": "20 months", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0002066", "hpo_label": "Gait ataxia", "negated": False, "onset": "2 years", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0002883", "hpo_label": "Hyperventilation", "negated": False, "onset": "2.5 years", "onset_bucket": "infancy", "system": "neurology"},
            {"hpo_id": "HP:0002240", "hpo_label": "Hepatomegaly", "negated": True, "onset": "", "onset_bucket": "infancy", "system": "metabolic"},
        ],
    },
]
