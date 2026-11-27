# Odyssey-Dx V2 — Mathematical Algorithms

## 1. Resnik Most Informative Common Ancestor (`MICA`) over `IS_A*` Closures

Each HPO term $t$ has transitive ancestor set $\text{anc}(t)$ and Information Content:

$$\text{IC}(t) = -\log\left(\frac{\text{count}(t)}{N_{\text{diseases}}}\right)$$

For patient findings $Q$ and disease annotations $D$, each query term $q \in Q$ matches the deepest common ancestor shared with $D$:

$$\text{Sim}_{\text{Resnik}}(Q, D) = \frac{1}{|Q|} \sum_{q \in Q} \max_{d \in D} \text{IC}\big(\text{MICA}(q, d)\big)$$

## 2. Orphanet Frequency-Weighted Bayesian Likelihood Ratio (`LR`)

Clinical frequency tiers from `en_product4.xml` and `phenotype.hpoa` map to $P(f \mid D)$:
- Obligate: `0.99`
- Very Frequent: `0.89`
- Frequent: `0.55`
- Occasional: `0.17`
- Very Rare: `0.04`
- Excluded: `0.01`

Log-odds updates across present ($+$) and excluded ($-$) findings:

$$\text{LR}_+(f, D) = \frac{P(f \mid D)}{P(f \mid \neg D)}, \qquad \text{LR}_-(f, D) = \frac{1 - P(f \mid D)}{1 - P(f \mid \neg D)}$$

Posteriors are softmax-normalized across the Top-$K$ shortlist into calibrated `0%–100%` probabilities.

## 3. Shannon Information-Gain "Next Best Question" Splitter

Across the Top-10 candidate distribution $P(D)$ with entropy $H(D)$:

$$IG(F) = H(D) - \Big[ P(F=1)\,H(D \mid F=1) + P(F=0)\,H(D \mid F=0) \Big]$$

Computed in vectorized NumPy over all unasked candidate features in `< 20 ms` (zero LLM calls).

## 4. Divergence Rebuttal Gate & Deterministic Citation Verifier

1. Six parallel specialists evaluate Top-5 candidates.
2. If Top-2 specialists diverge or Red-Team flags an `Obligate Contradiction`, at most 1 rebuttal round runs.
3. All `HP:*`, `ORPHA:*`, `OMIM:*`, and `PMID:*` tokens are verified deterministically against the ontology store / Neo4j and NCBI E-Utilities (`esummary.fcgi`).
