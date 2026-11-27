"""
Unified Neo4j Ontology Ingestion Pipeline for Odyssey-Dx V2.

Ingests:
  1. hp.obo -> Phenotype nodes + IS_A edges
  2. phenotype.hpoa + en_product4.xml -> Disease nodes + HAS_PHENOTYPE edges with freq_prob
  3. en_product9_ages.xml -> Disease.onset_buckets property
  4. en_product6.xml + genes_to_disease.txt -> Gene nodes + CAUSED_BY/ASSOCIATED_WITH edges
  5. Precomputed IC values -> Phenotype.ic property

Run with:
  python -m app.graph.ingest_ontology
"""

from __future__ import annotations

import logging
import os
import sys
from pathlib import Path

from neo4j import GraphDatabase

from app.config import DATA_DIR, NEO4J_PASSWORD, NEO4J_URI, NEO4J_USER
from app.graph.knowledge_store import OntologyKnowledgeStore, parse_hp_obo

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger(__name__)


def create_indexes(driver) -> None:
    """Create Neo4j full-text and property indexes for Phenotype, Disease, and Gene nodes."""
    statements = [
        (
            "full-text index 'phenotype_names'",
            """
            CREATE FULLTEXT INDEX phenotype_names IF NOT EXISTS
            FOR (p:Phenotype)
            ON EACH [p.name, p.synonyms]
            """,
        ),
        (
            "property index on Phenotype(id)",
            "CREATE INDEX phenotype_id IF NOT EXISTS FOR (p:Phenotype) ON (p.id)",
        ),
        (
            "property index on Disease(id)",
            "CREATE INDEX disease_id IF NOT EXISTS FOR (d:Disease) ON (d.id)",
        ),
        (
            "property index on Gene(symbol)",
            "CREATE INDEX gene_symbol IF NOT EXISTS FOR (g:Gene) ON (g.symbol)",
        ),
    ]
    with driver.session() as session:
        for label, cypher in statements:
            try:
                session.run(cypher)
                logger.info(f"Ensured {label}")
            except Exception as exc:
                logger.warning(f"Index creation warning ({label}): {exc}")


def ingest_store_to_neo4j(store: OntologyKnowledgeStore, driver, batch_size: int = 4000) -> None:
    """Write the complete OntologyKnowledgeStore into Neo4j."""
    create_indexes(driver)

    # 1. Phenotype nodes (with IC & synonyms)
    pheno_rows = [
        {
            "id": hid,
            "name": name,
            "synonyms": " | ".join(store.hpo_synonyms.get(hid, [])),
            "ic": store.ic.get(hid, store.max_ic),
        }
        for hid, name in store.hpo_names.items()
    ]
    logger.info(f"Ingesting {len(pheno_rows):,} Phenotype nodes...")
    for i in range(0, len(pheno_rows), batch_size):
        with driver.session() as session:
            session.run(
                """
                UNWIND $batch AS row
                MERGE (p:Phenotype {id: row.id})
                SET p.name = row.name,
                    p.synonyms = row.synonyms,
                    p.ic = row.ic
                """,
                batch=pheno_rows[i:i + batch_size],
            )

    # 1b. IS_A ontology hierarchy edges
    obo_path = DATA_DIR / "hp.obo"
    if obo_path.exists():
        _, _, parents_map, _ = parse_hp_obo(obo_path)
        is_a_rows = [
            {"child": child, "parent": parent}
            for child, plist in parents_map.items()
            for parent in plist
        ]
        logger.info(f"Ingesting {len(is_a_rows):,} IS_A hierarchy edges...")
        for i in range(0, len(is_a_rows), batch_size * 2):
            with driver.session() as session:
                session.run(
                    """
                    UNWIND $batch AS row
                    MATCH (c:Phenotype {id: row.child})
                    MATCH (p:Phenotype {id: row.parent})
                    MERGE (c)-[:IS_A]->(p)
                    """,
                    batch=is_a_rows[i:i + batch_size * 2],
                )

    # 2. Disease nodes (with onset_buckets)
    disease_rows = [
        {
            "id": did,
            "name": name,
            "onset_buckets": store.disease_onsets.get(did, []),
        }
        for did, name in store.disease_names.items()
    ]
    logger.info(f"Ingesting {len(disease_rows):,} Disease nodes with onset priors...")
    for i in range(0, len(disease_rows), batch_size):
        with driver.session() as session:
            session.run(
                """
                UNWIND $batch AS row
                MERGE (d:Disease {id: row.id})
                SET d.name = row.name,
                    d.onset_buckets = row.onset_buckets
                """,
                batch=disease_rows[i:i + batch_size],
            )

    # 3. HAS_PHENOTYPE edges with calibrated freq_prob
    hp_edges = [
        {"disease_id": did, "hpo_id": hid, "freq_prob": prob}
        for did, phenos in store.disease_phenotypes.items()
        for hid, prob in phenos.items()
    ]
    logger.info(f"Ingesting {len(hp_edges):,} frequency-weighted HAS_PHENOTYPE edges...")
    for i in range(0, len(hp_edges), batch_size):
        with driver.session() as session:
            session.run(
                """
                UNWIND $batch AS row
                MATCH (d:Disease {id: row.disease_id})
                MATCH (p:Phenotype {id: row.hpo_id})
                MERGE (d)-[r:HAS_PHENOTYPE]->(p)
                SET r.freq_prob = row.freq_prob
                """,
                batch=hp_edges[i:i + batch_size],
            )

    # 4. Gene nodes and CAUSED_BY / ASSOCIATED_WITH edges
    all_genes = sorted({g for genes in store.disease_genes.values() for g in genes})
    logger.info(f"Ingesting {len(all_genes):,} Gene nodes...")
    for i in range(0, len(all_genes), batch_size):
        with driver.session() as session:
            session.run(
                """
                UNWIND $batch AS row
                MERGE (g:Gene {symbol: row.symbol})
                """,
                batch=[{"symbol": g} for g in all_genes[i:i + batch_size]],
            )

    gene_edges = [
        {"disease_id": did, "gene_symbol": g}
        for did, genes in store.disease_genes.items()
        for g in genes
    ]
    logger.info(f"Ingesting {len(gene_edges):,} gene-disease edges...")
    for i in range(0, len(gene_edges), batch_size):
        with driver.session() as session:
            session.run(
                """
                UNWIND $batch AS row
                MATCH (d:Disease {id: row.disease_id})
                MATCH (g:Gene {symbol: row.gene_symbol})
                MERGE (d)-[:CAUSED_BY]->(g)
                MERGE (d)-[:ASSOCIATED_WITH]->(g)
                """,
                batch=gene_edges[i:i + batch_size],
            )


def main() -> int:
    if not NEO4J_PASSWORD:
        logger.error("NEO4J_PASSWORD is not set in backend/.env")
        return 1

    store = OntologyKnowledgeStore.build_from_data_dir(DATA_DIR, use_cache=True)
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    try:
        driver.verify_connectivity()
        ingest_store_to_neo4j(store, driver)
        logger.info("Neo4j V2 ontology ingestion complete!")
    finally:
        driver.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
