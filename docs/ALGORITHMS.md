# Odyssey-Dx V2 — Mathematical Algorithms

This document summarizes the four deterministic and hybrid algorithms powering Odyssey-Dx V2 and their exact parameters in `backend/app/graph/` and `backend/app/agents/`.

---

## Algorithm 1: Resnik `MICA` Similarity over `IS_A*` Closures

Implemented in `backend/app/graph/mica_bayes.py` (`compute_mica_term_similarity`, `score_diseases_v2`).

Clinicians and phenotypes often describe findings at different ontology depths (e.g., `"Generalized tonic-clonic seizure"` vs. a disease annotated with parent term `"Seizure"`). Each phenotype term $t$ carries transitive ancestor closure $\text{anc}(t)$ and Information Content:

$$\text{IC}(t) = -\log\!\left(\frac{\text{count}(t)}{N_{\text{diseases}}}\right)$$

For each present patient phenotype $q \in Q$ and disease $D$ (whose annotated terms and ancestors form $D_{\text{anc}}$):

1. Candidate disease pooling uses an inverted ancestor index restricted to informative ancestors ($\text{IC}(a) \ge 0.8$, relaxing to $\ge 0.05$ only if empty) so broad root classes never dilute candidate retrieval.
2. For each query term $q$, the deepest common ancestor is selected:

$$\text{MICA}(q, D) = \arg\max_{a \in \text{anc}(q) \cap D_{\text{anc}}} \text{IC}(a)$$

3. A semantic similarity ratio blends hierarchy depth into likelihood updates:

$$\text{ratio}(q, D) = \min\!\left(1.0,\; \frac{\text{IC}(\text{MICA}(q, D))}{\max(\text{IC}(q),\, 10^{-6})}\right)$$

Ancestor matches qualify as semantic hits when $\text{IC}(\text{MICA}) \ge 0.8$ and $\text{ratio} \ge 0.30$.

---

## Algorithm 2: Orphanet Frequency Bayesian Likelihood Ratio (`LR`)

Implemented in `backend/app/graph/mica_bayes.py` (`score_diseases_v2`) and `backend/app/config.py`.

### Prior & Frequency Mapping

Orphanet `en_product4.xml` and `phenotype.hpoa` frequency qualifiers map to $P(f \mid D)$:

| HPO Term / Tier | Frequency Tier | $P(f \mid D)$ |
| :--- | :--- | :---: |
| `HP:0040280` | Obligate | `0.99` |
| `HP:0040281` | Very Frequent | `0.89` |
| `HP:0040282` | Frequent | `0.55` |
| `HP:0040283` | Occasional | `0.17` |
| `HP:0040284` | Very Rare | `0.04` |
| `HP:0040285` | Excluded | `0.01` |
| *(unspecified)* | Default Fallback | `0.50` |

### Log-Odds Accumulation

Starting from uniform rare-disease prior $\pi = 1 / N_{\text{diseases}}$, each present finding $q$ and absent finding $n$ shifts log-odds:

- **Direct present hit** ($q \in D$): $\text{LR}_+ = \text{clip}\!\left(\frac{P(q \mid D)}{P_{\text{bg}}(q)},\; 0.2,\; 80.0\right)$
- **Hierarchy MICA hit** ($\text{ratio} \ge 0.30$): interpolates $P_{\text{eff}} = \text{ratio}\cdot P(a \mid D) + (1 - \text{ratio})\,P_{\text{bg}}(q)$ with $\text{LR}_+ \in [0.5, 40.0]$; non-matches apply a gentle miss factor ($\ln 0.65$).
- **Explicitly excluded finding** ($n$ absent in patient, present in $D$ or descendants with $P > 0.05$):

$$\text{LR}_-(n, D) = \text{clip}\!\left(\frac{1 - P(n \mid D)}{\max(1 - P_{\text{bg}}(n),\, 0.05)},\; 0.01,\; 1.0\right)$$

- **Age-of-onset alignment** (`en_product9_ages.xml`): adds `+0.65` log-odds on window match and `-1.85` on conflict.
- **Composite log-odds & calibrated posterior**: blends log-likelihood with cumulative MICA semantic density ($\text{log\_odds} = \text{base} + \Delta\text{LR} + 0.55\sum \text{IC}_{\text{MICA}}$) and softmax-normalizes the Top-$K$ shortlist onto `0%–100%` `bayesian_posterior`.

---

## Algorithm 3: Shannon Information-Gain Clarifier (`< 20 ms`)

Implemented in `backend/app/graph/info_gain.py` (`select_next_best_questions`).

```mermaid
flowchart LR
    P["Top-10 Candidate Posteriors P(D)"] --> E["Base Entropy H(D)"]
    M["Unasked Features F (IC >= 0.8) -> Matrix P(F | D)"] --> J["Vectorized NumPy Joint Splits P(D, F=1) & P(D, F=0)"]
    E --> IG["IG(F) = H(D) - E[H(D | F)]"]
    J --> IG
    IG --> Out["Top-3 Next Best Questions (< 20 ms)"]
```

For each unasked, non-redundant feature $F$ annotated on any Top-10 disease with $\text{IC}(F) \ge 0.8$:

$$IG(F) = H(D) - \Big[ P(F=1)\,H(D \mid F=1) + P(F=0)\,H(D \mid F=0) \Big]$$

A `0.02` background floor covers diseases without an explicit annotation for $F$, and `0.45` covers ancestor-only support. All candidates are evaluated in a single NumPy matrix pass without touching an LLM.

---

## Algorithm 4: Divergence Gate, Citation Verifier & CMO Blending

Implemented in `backend/app/agents/guardrails.py`, `citation_verifier.py`, and `workflow.py`.

1. **Divergence & Obligate-Contradiction Gate**:
   - Triggers at most **`1` targeted rebuttal turn** (`MAX_REBUTTAL_ROUNDS = 1`) if specialists show sharp polarization on Rank `#1` or `#2`, an explicitly excluded finding has $P(f \mid D) \ge 0.80$ (`obligate_contradiction`), or the Red-Team reviewer flags unresolved risk.
2. **Deterministic Citation Verifier (`citation_verifier.py`)**:
   - Validates every `HP:\d{7}` against canonical HPO IDs and disease links, `ORPHA:` / `OMIM:` against indexed diseases, and `PMID:` via batched cached calls to NCBI E-Utilities (`esummary.fcgi`), stripping fabricated IDs before final synthesis.
3. **Chief Medical Officer Composite Score (`cmo_node`, `config.py`)**:

$$\text{graph\_score} = 0.55 \cdot \text{graph\_norm} + 0.45 \cdot \text{bayesian\_posterior}$$

$$\text{final\_score} = 0.65 \cdot \text{graph\_score} + 0.35 \cdot \frac{\text{panel\_consensus} + 1}{2} - 0.08 \cdot N_{\text{major\_objections}}$$
