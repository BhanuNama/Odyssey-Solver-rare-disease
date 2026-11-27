import { useState, useMemo, useRef, useCallback } from 'react';
import {
  Network,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Filter,
  Move,
  Code,
} from 'lucide-react';

export default function GraphVisualization({ phenotypes = [], ranking = [] }) {
  const svgRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [showQuery, setShowQuery] = useState(false);
  const [showAbsent, setShowAbsent] = useState(false);
  const [candidateCount, setCandidateCount] = useState(5);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activePhenotypes = useMemo(() => {
    if (showAbsent) return phenotypes;
    return (phenotypes || []).filter((p) => !p.negated);
  }, [phenotypes, showAbsent]);

  const topDiseases = useMemo(() => (ranking || []).slice(0, candidateCount), [ranking, candidateCount]);

  const geneList = useMemo(() => {
    const set = new Set();
    topDiseases.forEach((d) => (d.genes || []).forEach((g) => set.add(g)));
    return Array.from(set);
  }, [topDiseases]);

  const layout = useMemo(() => {
    const rowCount = Math.max(activePhenotypes.length, topDiseases.length, geneList.length, 3);
    const width = 1080;
    const height = Math.max(460, rowCount * 72 + 100);
    const phenoX = 180;
    const diseaseX = 540;
    const geneX = 910;

    const nodes = [];
    const links = [];

    const phenoSpacing = (height - 110) / Math.max(1, activePhenotypes.length);
    activePhenotypes.forEach((p, idx) => {
      nodes.push({
        id: p.hpo_id,
        label: p.hpo_label || p.text,
        type: 'phenotype',
        system: p.system || 'other',
        onset: p.onset,
        negated: p.negated,
        x: phenoX,
        y: 60 + idx * phenoSpacing + phenoSpacing / 2,
        data: p,
      });
    });

    const diseaseSpacing = (height - 110) / Math.max(1, topDiseases.length);
    topDiseases.forEach((d, idx) => {
      const node = {
        id: d.id,
        label: d.name,
        type: 'disease',
        rank: idx + 1,
        final_score: d.final_score,
        genes: d.genes || [],
        matched_hpo: d.matched_hpo || [],
        x: diseaseX,
        y: 60 + idx * diseaseSpacing + diseaseSpacing / 2,
        data: d,
      };
      nodes.push(node);

      (d.matched_hpo || []).forEach((hpoId) => {
        const phenoNode = nodes.find((n) => n.id === hpoId && n.type === 'phenotype');
        if (phenoNode) {
          links.push({ id: `${hpoId}->${d.id}`, source: phenoNode, target: node, type: 'phenotype-disease' });
        }
      });

      (d.genes || []).forEach((sym) => {
        links.push({ id: `${d.id}->${sym}`, sourceId: d.id, targetSymbol: sym, type: 'disease-gene' });
      });
    });

    const geneSpacing = (height - 110) / Math.max(1, geneList.length);
    geneList.forEach((g, idx) => {
      nodes.push({
        id: `gene-${g}`,
        symbol: g,
        label: g,
        type: 'gene',
        x: geneX,
        y: 60 + idx * geneSpacing + geneSpacing / 2,
      });
    });

    const resolvedLinks = links
      .map((link) => {
        if (link.type === 'disease-gene') {
          const source = nodes.find((n) => n.id === link.sourceId);
          const target = nodes.find((n) => n.type === 'gene' && n.symbol === link.targetSymbol);
          return { ...link, source, target };
        }
        return link;
      })
      .filter((l) => l.source && l.target);

    return { width, height, nodes, links: resolvedLinks };
  }, [activePhenotypes, topDiseases, geneList]);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const activeNode = selectedNode || hoveredNode;
  const isHighlighted = (link) => activeNode && (activeNode.id === link.source.id || activeNode.id === link.target.id);

  if (!phenotypes?.length || !ranking?.length) {
    return (
      <div className="paper-sheet anim-sheet">
        <div className="paper-sheet-body" style={{ padding: '3rem', textAlign: 'center' }}>
          <Network size={36} className="text-muted" style={{ margin: '0 auto 12px' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>Knowledge Graph Ready</div>
          <div className="text-sm text-secondary">Analyze a clinical case in Studio to inspect the 3-Tier Phenotype → Disease → Gene graph.</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="paper-sheet anim-sheet"
      style={{
        position: isFullscreen ? 'fixed' : 'relative',
        inset: isFullscreen ? 12 : 'auto',
        zIndex: isFullscreen ? 500 : 1,
      }}
    >
      <div className="paper-sheet-header">
        <div className="flex items-center gap-sm">
          <Network size={17} className="text-primary" />
          <span style={{ fontWeight: 800, fontSize: '1rem' }}>
            3-Tier <span className="serif-italic" style={{ color: 'var(--cobalt)', fontSize: '1.12rem' }}>Knowledge Graph</span>
          </span>
        </div>

        <div className="flex items-center flex-wrap gap-xs">
          <div className="segmented-bar">
            <button className="segmented-pill" onClick={() => setZoom((z) => Math.min(z + 0.15, 2.4))}><ZoomIn size={13} /></button>
            <span className="mono text-xs" style={{ padding: '4px 6px', fontWeight: 700 }}>{Math.round(zoom * 100)}%</span>
            <button className="segmented-pill" onClick={() => setZoom((z) => Math.max(z - 0.15, 0.45))}><ZoomOut size={13} /></button>
            <button className="segmented-pill" onClick={handleReset}><RotateCcw size={12} /></button>
          </div>

          <div className="segmented-bar">
            <button className={`segmented-pill${candidateCount === 3 ? ' active' : ''}`} onClick={() => setCandidateCount(3)}>Top 3</button>
            <button className={`segmented-pill${candidateCount === 5 ? ' active' : ''}`} onClick={() => setCandidateCount(5)}>Top 5</button>
          </div>

          {phenotypes.some((p) => p.negated) && (
            <button className={`tag-pill ${showAbsent ? 'tag-crimson' : 'tag-paper'}`} style={{ cursor: 'pointer' }} onClick={() => setShowAbsent(!showAbsent)}>
              <Filter size={11} />
              <span>{showAbsent ? 'Showing Excluded' : 'Hide Excluded'}</span>
            </button>
          )}

          <button className={`tag-pill ${showQuery ? 'tag-cobalt' : 'tag-paper'}`} style={{ cursor: 'pointer' }} onClick={() => setShowQuery(!showQuery)}>
            <Code size={11} />
            <span>Cypher</span>
          </button>

          <button className="tag-pill tag-paper" style={{ cursor: 'pointer' }} onClick={() => setIsFullscreen(!isFullscreen)}>
            {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {showQuery && (
        <div style={{ padding: '10px 20px', background: 'var(--paper-tint-cobalt)', borderBottom: '1px solid var(--line-hairline)' }}>
          <div className="mono text-xs" style={{ color: 'var(--ink-primary)', lineHeight: 1.55 }}>
            <strong style={{ color: 'var(--emerald)' }}>MATCH</strong> (p:Phenotype)-[:IS_A*0..]-&gt;(a:Phenotype)&lt;-[r:HAS_PHENOTYPE]-(d:Disease)-[:CAUSED_BY]-&gt;(g:Gene)<br />
            <strong style={{ color: 'var(--emerald)' }}>WHERE</strong> p.id IN $present_ids <strong style={{ color: 'var(--emerald)' }}>RETURN</strong> d.id, r.freq_prob, collect(DISTINCT g.symbol)
          </div>
        </div>
      )}

      <div className="paper-sheet-body">
        <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
          <span className="text-xs text-muted flex items-center gap-xs">
            <Move size={12} /> Drag canvas to pan &bull; Click any node to spotlight connections
          </span>
          <span className="tag-pill tag-paper mono" style={{ fontSize: '0.66rem' }}>
            {layout.nodes.length} Nodes &bull; {layout.links.length} Edges
          </span>
        </div>

        <div
          onMouseDown={(e) => { if (e.button === 0) { setIsDragging(true); setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y }); } }}
          onMouseMove={(e) => { if (isDragging) setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }); }}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          style={{
            background: 'var(--paper-canvas)',
            border: '1px solid var(--line-hairline)',
            borderRadius: 14,
            overflow: 'hidden',
            cursor: isDragging ? 'grabbing' : 'grab',
            position: 'relative',
            height: isFullscreen ? 'calc(100vh - 200px)' : Math.min(layout.height + 20, 520),
            userSelect: 'none',
          }}
        >
          <div style={{ position: 'absolute', top: 10, left: 0, right: 0, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', textAlign: 'center', pointerEvents: 'none', zIndex: 5 }}>
            <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Phenotypes (HPO)</span>
            <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Candidate Diseases</span>
            <span className="text-xs text-muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Causative Genes</span>
          </div>

          <svg ref={svgRef} viewBox={`0 0 ${layout.width} ${layout.height}`} width="100%" height="100%" style={{ display: 'block' }}>
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {layout.links.map((link) => {
                const hi = isHighlighted(link);
                const dimmed = activeNode && !hi;
                const isGene = link.type === 'disease-gene';
                const x1 = link.source.x + (link.source.type === 'phenotype' ? 95 : 108);
                const y1 = link.source.y;
                const x2 = link.target.x - (link.target.type === 'gene' ? 46 : 108);
                const y2 = link.target.y;
                const dx = (x2 - x1) * 0.5;
                return (
                  <path
                    key={link.id}
                    d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={hi ? (isGene ? '#6338e8' : '#254edb') : isGene ? 'rgba(99, 56, 232, 0.25)' : 'rgba(37, 78, 219, 0.22)'}
                    strokeWidth={hi ? 2.8 : 1.5}
                    strokeDasharray={isGene ? '4 4' : undefined}
                    opacity={dimmed ? 0.18 : 1}
                    style={{ transition: 'opacity 180ms ease, stroke-width 180ms ease' }}
                  />
                );
              })}

              {layout.nodes.map((node) => {
                const focused = activeNode?.id === node.id;
                if (node.type === 'phenotype') {
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => { e.stopPropagation(); setSelectedNode(selectedNode?.id === node.id ? null : node); }}
                      onMouseEnter={() => setHoveredNode(node)}
                      onMouseLeave={() => setHoveredNode(null)}
                    >
                      <rect x="-95" y="-22" width="190" height="44" rx="10" fill={focused ? '#eef7f4' : '#ffffff'} stroke={focused ? '#0e7c66' : node.negated ? '#fca5a5' : 'rgba(18,21,28,0.12)'} strokeWidth={focused ? 2 : 1} />
                      <circle cx="-78" cy="0" r="4.5" fill={node.negated ? '#c43434' : '#0e7c66'} />
                      <text x="-65" y="-3" fontSize="11" fontWeight="700" fill="#12151c" textDecoration={node.negated ? 'line-through' : 'none'}>
                        {node.label.length > 20 ? `${node.label.slice(0, 18)}…` : node.label}
                      </text>
                      <text x="-65" y="11" fontSize="9" fontFamily="var(--font-mono)" fill={node.negated ? '#c43434' : '#0e7c66'}>
                        {node.negated ? 'EXCLUDED' : node.id}
                      </text>
                    </g>
                  );
                }
                if (node.type === 'disease') {
                  const isTop = node.rank === 1;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => { e.stopPropagation(); setSelectedNode(selectedNode?.id === node.id ? null : node); }}
                      onMouseEnter={() => setHoveredNode(node)}
                      onMouseLeave={() => setHoveredNode(null)}
                    >
                      <rect x="-108" y="-26" width="216" height="52" rx="12" fill={focused ? '#f2f5fc' : '#ffffff'} stroke={focused || isTop ? '#254edb' : 'rgba(18,21,28,0.12)'} strokeWidth={focused || isTop ? 2 : 1} />
                      <circle cx="-88" cy="0" r="11" fill={isTop ? '#254edb' : '#edeae2'} />
                      <text x="-88" y="4" textAnchor="middle" fontSize="10" fontWeight="800" fill={isTop ? '#ffffff' : '#464c5a'}>#{node.rank}</text>
                      <text x="-68" y="-6" fontSize="11" fontWeight="700" fill="#12151c">
                        {node.label.length > 22 ? `${node.label.slice(0, 20)}…` : node.label}
                      </text>
                      <text x="-68" y="10" fontSize="9.5" fontFamily="var(--font-mono)" fill="#7c8394">
                        {node.id} &bull; {Math.round((node.data?.bayesian_posterior || 0) * 100)}% Post.
                      </text>
                    </g>
                  );
                }
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => { e.stopPropagation(); setSelectedNode(selectedNode?.id === node.id ? null : node); }}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                  >
                    <rect x="-46" y="-16" width="92" height="32" rx="16" fill={focused ? '#f5f3ff' : '#ffffff'} stroke={focused ? '#6338e8' : 'rgba(18,21,28,0.14)'} strokeWidth={focused ? 2 : 1} />
                    <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="800" fill="#6338e8" fontFamily="var(--font-mono)">{node.symbol}</text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {selectedNode && (
          <div style={{ marginTop: 12, padding: '12px 16px', background: '#ffffff', borderRadius: 12, border: '1px solid rgba(37, 78, 219, 0.25)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="flex items-center gap-xs">
                <span className="tag-pill tag-cobalt" style={{ textTransform: 'uppercase', fontSize: '0.62rem' }}>{selectedNode.type}</span>
                <strong style={{ fontSize: '0.92rem' }}>{selectedNode.label}</strong>
                <span className="mono text-xs text-muted">({selectedNode.id})</span>
              </div>
              <div className="text-xs text-secondary" style={{ marginTop: 3 }}>
                {selectedNode.type === 'disease' && `Rank #${selectedNode.rank} • Bayesian Posterior ${Math.round((selectedNode.data?.bayesian_posterior || 0) * 100)}% • Genes: ${selectedNode.genes?.join(', ') || 'None'}`}
                {selectedNode.type === 'phenotype' && `System: ${selectedNode.system} • Status: ${selectedNode.negated ? 'Excluded' : 'Present'}`}
                {selectedNode.type === 'gene' && `Causative Gene Symbol: ${selectedNode.symbol}`}
              </div>
            </div>
            <button className="btn-ink btn-ink-paper btn-sm" onClick={() => setSelectedNode(null)}>Clear</button>
          </div>
        )}

        <div className="graph-legend">
          <div className="graph-legend-item"><span className="graph-legend-dot" style={{ background: '#0e7c66' }} /><span>Patient Phenotypes</span></div>
          <div className="graph-legend-item"><span className="graph-legend-dot" style={{ background: '#254edb' }} /><span>Candidate Diseases</span></div>
          <div className="graph-legend-item"><span className="graph-legend-dot" style={{ background: '#6338e8' }} /><span>Causative Genes</span></div>
        </div>
      </div>
    </div>
  );
}
