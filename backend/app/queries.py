"""
Named Cypher queries for Odyssey-Dx V2.

All queries use parameterized Cypher ($param) for Neo4j graph lookups,
ontology verification, and V1 comparison baselines.
"""

# ── Map a free-text phrase to an HPO code ──────────────────────────
HPO_LOOKUP_QUERY = """
CALL db.index.fulltext.queryNodes('phenotype_names', $q)
YIELD node, score
WHERE score >= $cutoff
RETURN node.id    AS id,
       node.name  AS label,
       score
LIMIT 1
"""

# ── V1 Flat IC-weighted scoring query (kept for V1 vs V2 evals) ───
SCORE_QUERY = """
UNWIND $ids AS qid
MATCH (q:Phenotype {id: qid})-[:IS_A*0..]->(a:Phenotype)
      <-[:HAS_PHENOTYPE]-(d:Disease)
WITH d, qid, max(a.ic) AS best
WITH d, collect(qid) AS matched, sum(best) AS score
OPTIONAL MATCH (d)-[:CAUSED_BY|ASSOCIATED_WITH]->(g:Gene)
RETURN d.id                         AS id,
       d.name                       AS name,
       score,
       matched,
       collect(DISTINCT g.symbol)   AS genes
ORDER BY score DESC
LIMIT $k
"""

# ── Find diseases annotated with an absent finding ─────────────────
EXCLUDE_QUERY = """
UNWIND $ids AS nid
MATCH (n:Phenotype {id: nid})<-[:IS_A*0..]-(c:Phenotype)
      <-[:HAS_PHENOTYPE]-(d:Disease)
RETURN d.id                     AS id,
       collect(DISTINCT nid)    AS contradicted,
       count(DISTINCT nid)      AS n
"""

# ── Fetch the full phenotype annotation set for candidate diseases ─
ANNOTATION_QUERY = """
UNWIND $disease_ids AS did
MATCH (d:Disease {id: did})-[r:HAS_PHENOTYPE]->(p:Phenotype)
RETURN d.id         AS disease_id,
       p.id         AS hpo_id,
       p.name       AS hpo_label,
       r.frequency  AS frequency,
       r.freq_prob  AS freq_prob
"""

# ── Fetch genes associated with candidate diseases ─────────────────
GENE_QUERY = """
UNWIND $disease_ids AS did
MATCH (d:Disease {id: did})-[:CAUSED_BY|ASSOCIATED_WITH]->(g:Gene)
RETURN d.id         AS disease_id,
       g.symbol     AS gene
"""

# ── Verify HPO and Disease IDs deterministically in Neo4j ──────────
VERIFY_HPO_IDS_QUERY = """
UNWIND $ids AS hid
MATCH (p:Phenotype {id: hid})
RETURN p.id AS id, p.name AS name
"""

VERIFY_DISEASE_IDS_QUERY = """
UNWIND $ids AS did
MATCH (d:Disease {id: did})
RETURN d.id AS id, d.name AS name, d.onset_buckets AS onset_buckets
"""
