import { useMemo, useRef, useState } from 'react';
import { StepControls, useStepper } from './useStepper';
import { labelFor, runGraphAlgo, type Algo, type EState, type GEdge, type GFrame, type GNode, type NState } from '../../utils/graphPlay';

/* ──────────────────────────────────────────────────────────────────────────
   GRAPH PLAYGROUND — draw your own graph, then run BFS / DFS / Dijkstra / Prim on it.
   Tools: ⭕ add nodes (click the canvas) · ➖ connect two nodes · ✋ move / select · 🗑 erase.
   ────────────────────────────────────────────────────────────────────────── */

const W = 760, H = 420, R = 20, MAX_NODES = 20;
type Tool = 'move' | 'node' | 'edge' | 'erase';

const SAMPLE_NODES: GNode[] = [
  { id: 0, label: 'A', x: 90, y: 210 }, { id: 1, label: 'B', x: 230, y: 90 }, { id: 2, label: 'C', x: 230, y: 330 },
  { id: 3, label: 'D', x: 400, y: 90 }, { id: 4, label: 'E', x: 400, y: 330 }, { id: 5, label: 'F', x: 560, y: 210 }, { id: 6, label: 'G', x: 680, y: 100 },
];
const SAMPLE_EDGES: GEdge[] = [
  { id: 0, a: 0, b: 1, w: 4 }, { id: 1, a: 0, b: 2, w: 1 }, { id: 2, a: 2, b: 1, w: 2 }, { id: 3, a: 1, b: 3, w: 1 },
  { id: 4, a: 2, b: 4, w: 5 }, { id: 5, a: 3, b: 4, w: 2 }, { id: 6, a: 3, b: 5, w: 3 }, { id: 7, a: 4, b: 5, w: 1 }, { id: 8, a: 5, b: 6, w: 2 },
];

const NODE_COL: Record<NState, string> = {
  source: 'var(--ac)', target: 'var(--ak)', current: 'var(--ap)', visited: 'var(--ag)', frontier: 'var(--ao)',
};
const EDGE_COL: Record<EState, string> = {
  look: 'var(--ao)', tree: 'var(--ac)', path: 'var(--ag)', reject: 'rgba(154,184,218,0.25)',
};

export default function GraphPlayground() {
  const [nodes, setNodes] = useState<GNode[]>(SAMPLE_NODES);
  const [edges, setEdges] = useState<GEdge[]>(SAMPLE_EDGES);
  const [directed, setDirected] = useState(false);
  const [weighted, setWeighted] = useState(true);
  const [tool, setTool] = useState<Tool>('move');
  const [pending, setPending] = useState<number | null>(null);
  const [selEdge, setSelEdge] = useState<number | null>(null);
  const [wInput, setWInput] = useState('3');
  const [algo, setAlgo] = useState<Algo>('bfs');
  const [source, setSource] = useState(0);
  const [target, setTarget] = useState<number | null>(6);
  const [frames, setFrames] = useState<GFrame[]>([]);
  const [msg, setMsg] = useState<{ text: string; kind: 'info' | 'ok' | 'error' }>({
    text: 'Pick a tool: ⭕ Node (click the canvas), ➖ Edge (click two nodes), ✋ Move (drag nodes). Then choose an algorithm and press Run.',
    kind: 'info',
  });
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; moved: boolean } | null>(null);
  const idSeq = useRef({ node: 100, edge: 100, label: 7 });

  const st = useStepper(frames.length, frames);
  const f: GFrame | undefined = frames[st.idx];
  const say = (text: string, kind: 'info' | 'ok' | 'error' = 'info') => setMsg({ text, kind });
  const reset = () => { setFrames([]); };

  const nodeById = useMemo(() => new Map(nodes.map(n => [n.id, n])), [nodes]);
  const lab = (id: number) => nodeById.get(id)?.label ?? '?';
  // the chosen start node, or the first node when the chosen one no longer exists (e.g. after Clear / erase)
  const srcId = nodeById.has(source) ? source : (nodes[0]?.id ?? -1);
  const tgtId = target !== null && nodeById.has(target) ? target : null;

  const toSvg = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
    return { x: Math.min(W - R, Math.max(R, ((e.clientX - r.left) / r.width) * W)), y: Math.min(H - R, Math.max(R, ((e.clientY - r.top) / r.height) * H)) };
  };

  /* ───── editing ───── */
  const addNode = (x: number, y: number) => {
    if (nodes.length >= MAX_NODES) { say(`The playground holds at most ${MAX_NODES} nodes.`, 'error'); return; }
    if (nodes.some(n => Math.hypot(n.x - x, n.y - y) < R * 2.2)) { say('Too close to another node — click on an empty spot.', 'error'); return; }
    const id = idSeq.current.node++;
    const label = labelFor(idSeq.current.label++);
    setNodes(ns => [...ns, { id, label, x, y }]);
    reset();
    say(`Node ${label} added. Add more, or switch to ➖ Edge and click two nodes to connect them.`, 'ok');
  };
  const addEdge = (a: number, b: number) => {
    if (a === b) { say('A node cannot connect to itself here — pick a different second node.', 'error'); return; }
    const exists = edges.some(e => (e.a === a && e.b === b) || (!directed && e.a === b && e.b === a));
    if (exists) { say(`There is already an edge ${lab(a)}${directed ? ' → ' : ' – '}${lab(b)}.`, 'error'); return; }
    const w = weighted ? Math.min(99, Math.max(1, parseInt(wInput, 10) || 1)) : 1;
    const id = idSeq.current.edge++;
    setEdges(es => [...es, { id, a, b, w }]);
    reset();
    say(`Edge ${lab(a)}${directed ? ' → ' : ' – '}${lab(b)}${weighted ? ` (weight ${w})` : ''} added.`, 'ok');
  };
  const removeNode = (id: number) => {
    setNodes(ns => ns.filter(n => n.id !== id));
    setEdges(es => es.filter(e => e.a !== id && e.b !== id));
    reset(); say(`Node ${lab(id)} and its edges were erased.`, 'info');
  };
  const removeEdge = (id: number) => { setEdges(es => es.filter(e => e.id !== id)); if (selEdge === id) setSelEdge(null); reset(); say('Edge erased.', 'info'); };

  const onNodeDown = (e: React.PointerEvent, id: number) => {
    e.stopPropagation();
    if (tool === 'erase') { removeNode(id); return; }
    if (tool === 'edge') {
      if (pending === null) { setPending(id); say(`From ${lab(id)} — now click the node it should connect to.`, 'info'); }
      else { addEdge(pending, id); setPending(null); }
      return;
    }
    if (tool === 'move') {
      drag.current = { id, moved: false };
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      setSelEdge(null);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.moved = true;
    const p = toSvg(e);
    const id = drag.current.id;
    setNodes(ns => ns.map(n => (n.id === id ? { ...n, x: p.x, y: p.y } : n)));
  };
  const onUp = () => { drag.current = null; };
  const onBgDown = (e: React.PointerEvent) => {
    if (tool === 'node') { const p = toSvg(e); addNode(p.x, p.y); }
    else { setSelEdge(null); if (tool === 'edge') setPending(null); }
  };
  const onEdgeDown = (e: React.PointerEvent, id: number) => {
    e.stopPropagation();
    if (tool === 'erase') { removeEdge(id); return; }
    setSelEdge(id);
    const ed = edges.find(x => x.id === id);
    if (ed) { setWInput(String(ed.w)); say(`Edge ${lab(ed.a)}${directed ? ' → ' : ' – '}${lab(ed.b)} selected${weighted ? ' — change its weight in the box above.' : '.'}`, 'info'); }
  };
  const changeWeight = (v: string) => {
    setWInput(v);
    const n = parseInt(v, 10);
    if (selEdge !== null && n >= 1 && n <= 99) { setEdges(es => es.map(e => (e.id === selEdge ? { ...e, w: n } : e))); reset(); }
  };

  const loadSample = () => {
    setNodes(SAMPLE_NODES); setEdges(SAMPLE_EDGES); idSeq.current = { node: 100, edge: 100, label: 7 };
    setSource(0); setTarget(6); setSelEdge(null); setPending(null); reset(); say('Sample graph loaded.', 'info');
  };
  const randomGraph = () => {
    const n = 7, ns: GNode[] = [];
    for (let i = 0; i < n; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      ns.push({ id: i, label: labelFor(i), x: 90 + col * 195 + (Math.random() - 0.5) * 70, y: 100 + row * 200 + (Math.random() - 0.5) * 90 });
    }
    const es: GEdge[] = [];
    const has = (a: number, b: number) => es.some(e => (e.a === a && e.b === b) || (!directed && e.a === b && e.b === a));
    const add = (a: number, b: number) => { if (a !== b && !has(a, b)) es.push({ id: es.length, a, b, w: 1 + Math.floor(Math.random() * 9) }); };
    for (let i = 1; i < n; i++) add(Math.floor(Math.random() * i), i);            // a spanning tree so the graph is connected
    for (let k = 0; k < 4; k++) add(Math.floor(Math.random() * n), Math.floor(Math.random() * n));
    setNodes(ns); setEdges(es); idSeq.current = { node: 100, edge: 100, label: n };
    setSource(0); setTarget(n - 1); setSelEdge(null); setPending(null); reset(); say('Random connected graph created.', 'info');
  };
  const clearAll = () => { setNodes([]); setEdges([]); idSeq.current = { node: 100, edge: 100, label: 0 }; setSelEdge(null); setPending(null); reset(); say('Canvas cleared. Use ⭕ Node and click to add nodes.', 'info'); };
  const randomWeights = () => { setEdges(es => es.map(e => ({ ...e, w: 1 + Math.floor(Math.random() * 9) }))); reset(); say('All edges got new random weights.', 'info'); };

  /* ───── run ───── */
  const run = () => {
    if (nodes.length === 0) { say('The canvas is empty — add some nodes first.', 'error'); return; }
    if (algo === 'prim' && directed) { say('Prim’s minimum spanning tree works on UNDIRECTED graphs — switch “Directed” off.', 'error'); return; }
    const eff = weighted ? edges : edges.map(e => ({ ...e, w: 1 }));
    const fr = runGraphAlgo(algo, nodes, eff, directed, srcId, algo === 'dijkstra' ? tgtId : null);
    setFrames(fr); setSelEdge(null);
    say(`${algoName(algo)} from ${lab(srcId)} — ${fr.length} steps. Press Play or step with Next.`, 'ok');
  };

  const needsWeights = algo === 'dijkstra' || algo === 'prim';

  /* geometry of an edge (curved when the opposite direction also exists) */
  const geom = (e: GEdge) => {
    const a = nodeById.get(e.a), b = nodeById.get(e.b);
    if (!a || !b) return null;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const rev = directed && edges.some(o => o.a === e.b && o.b === e.a);
    const bend = rev ? 26 : 0;
    const nx = -uy, ny = ux;
    const cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
    // start / end on the circle borders, aimed at the control point
    const sa = Math.atan2(cy - a.y, cx - a.x), ea = Math.atan2(cy - b.y, cx - b.x);
    return {
      x1: a.x + Math.cos(sa) * R, y1: a.y + Math.sin(sa) * R,
      x2: b.x + Math.cos(ea) * (R + (directed ? 4 : 0)), y2: b.y + Math.sin(ea) * (R + (directed ? 4 : 0)),
      cx, cy, lx: (a.x + b.x) / 2 + nx * (bend ? bend * 0.62 : 0) + nx * 11, ly: (a.y + b.y) / 2 + ny * (bend ? bend * 0.62 : 0) + ny * 11, curved: !!bend,
    };
  };

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">🧪 Graph Playground</div>

      <div className="viz-controls">
        <button className={`viz-btn ${tool === 'move' ? 'green' : ''}`} onClick={() => { setTool('move'); setPending(null); }} title="Drag nodes around, click an edge to select it">✋ Move</button>
        <button className={`viz-btn ${tool === 'node' ? 'green' : ''}`} onClick={() => { setTool('node'); setPending(null); }} title="Click an empty spot to add a node">⭕ Node</button>
        <button className={`viz-btn ${tool === 'edge' ? 'green' : ''}`} onClick={() => { setTool('edge'); setPending(null); }} title="Click one node, then another">➖ Edge</button>
        <button className={`viz-btn ${tool === 'erase' ? 'red' : ''}`} onClick={() => { setTool('erase'); setPending(null); }} title="Click a node or an edge to delete it">🗑 Erase</button>
        <span className="tp-sep" />
        <button className={`viz-btn ${directed ? 'green' : ''}`} onClick={() => { setDirected(d => !d); reset(); }}>{directed ? '➡ Directed' : '↔ Undirected'}</button>
        <button className={`viz-btn ${weighted ? 'green' : ''}`} onClick={() => { setWeighted(w => !w); reset(); }}>{weighted ? '⚖ Weighted' : '⚖ Unweighted'}</button>
        {weighted && (
          <span className="tp-speed">weight
            <input className="viz-input" style={{ width: 54 }} value={wInput} inputMode="numeric" maxLength={2} onChange={e => changeWeight(e.target.value)} aria-label="edge weight" />
          </span>
        )}
      </div>
      <div className="viz-controls" style={{ marginTop: 0 }}>
        <button className="viz-btn" onClick={loadSample}>📋 Sample</button>
        <button className="viz-btn" onClick={randomGraph}>🌱 Random graph</button>
        {weighted && <button className="viz-btn" onClick={randomWeights}>🎲 Random weights</button>}
        <button className="viz-btn" onClick={clearAll}>🔄 Clear</button>
      </div>

      <div className="viz-controls gp-run">
        <span className="tp-speed">algorithm
          <select className="lab-select" value={algo} onChange={e => { setAlgo(e.target.value as Algo); reset(); }} aria-label="algorithm">
            <option value="bfs">BFS — breadth first</option>
            <option value="dfs">DFS — depth first</option>
            <option value="dijkstra">Dijkstra — shortest path</option>
            <option value="prim">Prim — minimum spanning tree</option>
          </select>
        </span>
        <span className="tp-speed">start
          <select className="lab-select" value={srcId} onChange={e => { setSource(parseInt(e.target.value, 10)); reset(); }} aria-label="start node">
            {nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </span>
        {algo === 'dijkstra' && (
          <span className="tp-speed">to
            <select className="lab-select" value={tgtId ?? ''} onChange={e => { setTarget(e.target.value === '' ? null : parseInt(e.target.value, 10)); reset(); }} aria-label="target node">
              <option value="">(all nodes)</option>
              {nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
          </span>
        )}
        <button className="viz-btn primary" onClick={run}>▶ Run</button>
        {needsWeights && !weighted && <span className="gp-warn">Unweighted: every edge counts as 1</span>}
      </div>

      {frames.length > 0 && <StepControls st={st} />}

      <div className="viz-stage gp-stage">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={`gp-svg tool-${tool}`}
          onPointerDown={onBgDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        >
          <defs>
            {(['base', 'tree', 'look', 'path', 'reject'] as const).map(k => (
              <marker key={k} id={`gp-ah-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0 L10 5 L0 10 z" fill={k === 'base' ? 'rgba(0,245,255,0.55)' : EDGE_COL[k]} />
              </marker>
            ))}
          </defs>

          {edges.map(e => {
            const g = geom(e);
            if (!g) return null;
            const es: EState | undefined = f?.edges[e.id];
            const col = es ? EDGE_COL[es] : 'rgba(0,245,255,0.35)';
            const path = g.curved ? `M${g.x1},${g.y1} Q${g.cx},${g.cy} ${g.x2},${g.y2}` : `M${g.x1},${g.y1} L${g.x2},${g.y2}`;
            return (
              <g key={e.id} className={`gp-edge${selEdge === e.id ? ' sel' : ''}`}>
                <path d={path} fill="none" stroke={col} strokeWidth={es === 'path' ? 4 : es === 'tree' ? 3 : 2} markerEnd={directed ? `url(#gp-ah-${es ?? 'base'})` : undefined} />
                <path d={path} fill="none" stroke="transparent" strokeWidth={16} onPointerDown={ev => onEdgeDown(ev, e.id)} style={{ cursor: tool === 'erase' ? 'pointer' : 'default' }} />
                {weighted && (
                  <g>
                    <rect x={g.lx - 11} y={g.ly - 9} width={22} height={16} rx={4} className="gp-wbg" />
                    <text x={g.lx} y={g.ly + 3} textAnchor="middle" className="gp-w">{e.w}</text>
                  </g>
                )}
              </g>
            );
          })}

          {nodes.map(n => {
            const s: NState | undefined = f?.nodes[n.id];
            const col = s ? NODE_COL[s] : 'rgba(0,245,255,0.55)';
            const d = f?.dist ? f.dist[n.id] : undefined;
            return (
              <g key={n.id} className={`gp-node${pending === n.id ? ' pending' : ''}`} onPointerDown={ev => onNodeDown(ev, n.id)}>
                <circle cx={n.x} cy={n.y} r={R} stroke={col} fill={s ? col : 'var(--bgc)'} fillOpacity={s ? 0.28 : 1} />
                <text x={n.x} y={n.y + 5} textAnchor="middle" className="gp-nt">{n.label}</text>
                {f?.dist && d !== undefined && <text x={n.x} y={n.y + R + 15} textAnchor="middle" className="gp-dist">{d === null ? '∞' : d}</text>}
              </g>
            );
          })}
          {nodes.length === 0 && <text x={W / 2} y={H / 2} textAnchor="middle" className="gp-empty">Empty canvas — choose ⭕ Node and click here</text>}
        </svg>
      </div>

      {f && (
        <div className="gp-side">
          {f.list && (
            <div className="cmp-card">
              <div className="cmp-card-t">{f.list.title}</div>
              <div className="cmp-pairs">
                {f.list.items.length ? f.list.items.map((x, i) => <span key={i} className={`cmp-pair${i === 0 ? ' hot' : ''}`}><b>{x}</b></span>) : <span className="cmp-dim">empty</span>}
              </div>
            </div>
          )}
          {f.order && (
            <div className="cmp-card">
              <div className="cmp-card-t">Visit order</div>
              <div className="cmp-pairs">{f.order.length ? f.order.map((x, i) => <span key={i} className="cmp-pair"><b>{x}</b></span>) : <span className="cmp-dim">—</span>}</div>
            </div>
          )}
        </div>
      )}

      <div className={`viz-info sq-msg ${f ? 'info' : msg.kind}`} role="status" aria-live="polite">{f ? f.msg : msg.text}</div>
      <div className="tp-hint">
        <span className="gp-key"><i style={{ background: 'var(--ap)' }} /> current</span>
        <span className="gp-key"><i style={{ background: 'var(--ao)' }} /> discovered / waiting</span>
        <span className="gp-key"><i style={{ background: 'var(--ag)' }} /> finished</span>
        <span className="gp-key"><i style={{ background: 'var(--ac)' }} /> start / tree edge</span> · Click an edge with ✋ to select it and change its weight.
      </div>
    </div>
  );
}

const algoName = (a: Algo) => ({ bfs: 'BFS', dfs: 'DFS', dijkstra: 'Dijkstra', prim: 'Prim' }[a]);
