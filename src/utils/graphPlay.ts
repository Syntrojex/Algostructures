/* Graph algorithms for the Graph Playground — each returns a list of animation frames. */

export interface GNode { id: number; x: number; y: number; label: string }
export interface GEdge { id: number; a: number; b: number; w: number }

export type NState = 'source' | 'target' | 'current' | 'visited' | 'frontier';
export type EState = 'look' | 'tree' | 'path' | 'reject';
export type Algo = 'bfs' | 'dfs' | 'dijkstra' | 'prim';

export interface GFrame {
  msg: string;
  nodes: Record<number, NState>;
  edges: Record<number, EState>;
  dist?: Record<number, number | null>;          // Dijkstra / Prim: best-known value per node (null = ∞)
  list?: { title: string; items: string[] };     // the queue / stack / priority queue, front first
  order?: string[];                              // visit order so far
}

export const labelFor = (i: number): string => {
  let s = '', n = i;
  do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
  return s;
};

interface Adj { to: number; edge: number; w: number }

function adjacency(nodes: GNode[], edges: GEdge[], directed: boolean): Map<number, Adj[]> {
  const m = new Map<number, Adj[]>();
  nodes.forEach(n => m.set(n.id, []));
  edges.forEach(e => {
    m.get(e.a)?.push({ to: e.b, edge: e.id, w: e.w });
    if (!directed) m.get(e.b)?.push({ to: e.a, edge: e.id, w: e.w });
  });
  const label = new Map(nodes.map(n => [n.id, n.label]));
  m.forEach(list => list.sort((p, q) => (label.get(p.to) as string).localeCompare(label.get(q.to) as string, undefined, { numeric: true }) || p.edge - q.edge));
  return m;
}

export function runGraphAlgo(algo: Algo, nodes: GNode[], edges: GEdge[], directed: boolean, source: number, target: number | null): GFrame[] {
  if (!nodes.some(n => n.id === source)) return [];
  const adj = adjacency(nodes, edges, directed);
  const lab = (id: number) => nodes.find(n => n.id === id)?.label ?? '?';
  const frames: GFrame[] = [];
  const ns: Record<number, NState> = {};
  const es: Record<number, EState> = {};
  const push = (msg: string, extra: Partial<GFrame> = {}) =>
    frames.push({ msg, nodes: { ...ns }, edges: { ...es }, ...extra });

  if (algo === 'bfs') {
    const seen = new Set<number>([source]);
    const q: number[] = [source];
    const order: string[] = [];
    ns[source] = 'frontier';
    push(`BFS starts at ${lab(source)}: put it in the queue and mark it discovered.`, { list: { title: 'Queue (front → back)', items: q.map(lab) }, order: [...order] });
    while (q.length) {
      const u = q.shift()!;
      ns[u] = 'current'; order.push(lab(u));
      push(`Take ${lab(u)} from the FRONT of the queue and visit it.`, { list: { title: 'Queue (front → back)', items: q.map(lab) }, order: [...order] });
      for (const { to, edge } of adj.get(u) ?? []) {
        if (!seen.has(to)) {
          seen.add(to); q.push(to); ns[to] = 'frontier'; es[edge] = 'tree';
          push(`${lab(to)} is new → discover it, add it to the BACK of the queue.`, { list: { title: 'Queue (front → back)', items: q.map(lab) }, order: [...order] });
        } else {
          es[edge] = es[edge] ?? 'reject';
          push(`${lab(to)} was already discovered → skip it.`, { list: { title: 'Queue (front → back)', items: q.map(lab) }, order: [...order] });
        }
      }
      ns[u] = 'visited';
    }
    push(`Queue is empty. BFS reached ${order.length} node${order.length === 1 ? '' : 's'}, closest first: ${order.join(' → ')}.`, { list: { title: 'Queue (front → back)', items: [] }, order: [...order] });
    return frames;
  }

  if (algo === 'dfs') {
    const seen = new Set<number>();
    const order: string[] = [];
    const stack: { u: number; it: number }[] = [];
    const items = () => stack.map(s => lab(s.u)).reverse();
    const title = 'Call stack (top first)';
    seen.add(source); ns[source] = 'current'; order.push(lab(source));
    stack.push({ u: source, it: 0 });
    push(`DFS starts at ${lab(source)} — visit it and go as deep as possible.`, { list: { title, items: items() }, order: [...order] });
    while (stack.length) {
      const top = stack[stack.length - 1];
      const nb = adj.get(top.u) ?? [];
      if (top.it >= nb.length) {
        ns[top.u] = 'visited'; stack.pop();
        if (stack.length) {
          ns[stack[stack.length - 1].u] = 'current';
          push(`${lab(top.u)} has no unvisited neighbours left → BACKTRACK to ${lab(stack[stack.length - 1].u)}.`, { list: { title, items: items() }, order: [...order] });
        }
        continue;
      }
      const { to, edge } = nb[top.it++];
      if (seen.has(to)) { es[edge] = es[edge] ?? 'reject'; push(`${lab(to)} was already visited → skip.`, { list: { title, items: items() }, order: [...order] }); continue; }
      seen.add(to); es[edge] = 'tree';
      ns[top.u] = 'frontier'; ns[to] = 'current'; order.push(lab(to));
      stack.push({ u: to, it: 0 });
      push(`Go deeper: ${lab(top.u)} → ${lab(to)} (new node).`, { list: { title, items: items() }, order: [...order] });
    }
    push(`Stack is empty. DFS visit order: ${order.join(' → ')}.`, { list: { title, items: [] }, order: [...order] });
    return frames;
  }

  if (algo === 'dijkstra') {
    const dist = new Map<number, number>();
    const prevEdge = new Map<number, number>();
    const prevNode = new Map<number, number>();
    const done = new Set<number>();
    const snap = (): Record<number, number | null> => { const o: Record<number, number | null> = {}; nodes.forEach(n => { o[n.id] = dist.has(n.id) ? (dist.get(n.id) as number) : null; }); return o; };
    const pqItems = () => [...dist.entries()].filter(([id]) => !done.has(id)).sort((a, b) => a[1] - b[1]).map(([id, d]) => `${lab(id)}:${d}`);
    const title = 'Priority queue (smallest first)';
    dist.set(source, 0); ns[source] = 'source';
    push(`Dijkstra from ${lab(source)}: distance to itself is 0, every other node starts at ∞.`, { dist: snap(), list: { title, items: pqItems() } });
    while (true) {
      let best: number | null = null;
      dist.forEach((d, id) => { if (!done.has(id) && (best === null || d < (dist.get(best) as number))) best = id; });
      if (best === null) break;
      const u: number = best;
      done.add(u);
      if (u !== source) ns[u] = 'current';
      push(`Pick the unfinished node with the SMALLEST distance: ${lab(u)} (${dist.get(u)}). Its distance is final now.`, { dist: snap(), list: { title, items: pqItems() } });
      for (const { to, edge, w } of adj.get(u) ?? []) {
        if (done.has(to)) continue;
        const nd = (dist.get(u) as number) + w;
        es[edge] = 'look';
        if (!dist.has(to) || nd < (dist.get(to) as number)) {
          const old = dist.get(to);
          dist.set(to, nd); prevEdge.set(to, edge); prevNode.set(to, u);
          if (ns[to] !== 'source') ns[to] = 'frontier';
          push(`Relax ${lab(u)} → ${lab(to)}: ${dist.get(u)} + ${w} = ${nd} ${old === undefined ? '(first time we can reach it)' : `< ${old}`} → better path found.`, { dist: snap(), list: { title, items: pqItems() } });
        } else {
          push(`Relax ${lab(u)} → ${lab(to)}: ${dist.get(u)} + ${w} = ${nd}, not better than ${dist.get(to)} → keep the old path.`, { dist: snap(), list: { title, items: pqItems() } });
        }
      }
      if (u !== source) ns[u] = 'visited';
      for (const k of Object.keys(es)) if (es[Number(k)] === 'look') delete es[Number(k)];
      for (const [, e] of prevEdge) es[e] = 'tree';
    }
    // path to target
    let pathMsg = 'Done: every reachable node now has its shortest distance.';
    if (target !== null && target !== source) {
      if (!dist.has(target)) pathMsg = `Done. ${lab(target)} cannot be reached from ${lab(source)}.`;
      else {
        const pn: string[] = [lab(target)];
        for (let cur = target; prevNode.has(cur); ) { const e = prevEdge.get(cur) as number; es[e] = 'path'; cur = prevNode.get(cur) as number; pn.unshift(lab(cur)); }
        ns[target] = 'target';
        pathMsg = `Done. Shortest path ${lab(source)} → ${lab(target)}: ${pn.join(' → ')} with total cost ${dist.get(target)}.`;
      }
    }
    push(pathMsg, { dist: snap(), list: { title, items: [] } });
    return frames;
  }

  /* Prim — minimum spanning tree (undirected) */
  const inTree = new Set<number>();
  const key = new Map<number, number>();
  const via = new Map<number, number>();
  const snap = (): Record<number, number | null> => { const o: Record<number, number | null> = {}; nodes.forEach(n => { o[n.id] = key.has(n.id) ? (key.get(n.id) as number) : null; }); return o; };
  const pqItems = () => [...key.entries()].filter(([id]) => !inTree.has(id)).sort((a, b) => a[1] - b[1]).map(([id, d]) => `${lab(id)}:${d}`);
  const title = 'Cheapest edge into the tree';
  let total = 0;
  key.set(source, 0);
  ns[source] = 'source';
  push(`Prim starts with ${lab(source)} as the whole tree. Repeatedly add the CHEAPEST edge that connects a new node.`, { dist: snap(), list: { title, items: pqItems() } });
  while (true) {
    let best: number | null = null;
    key.forEach((d, id) => { if (!inTree.has(id) && (best === null || d < (key.get(best) as number))) best = id; });
    if (best === null) break;
    const u: number = best;
    inTree.add(u);
    if (via.has(u)) { es[via.get(u) as number] = 'path'; total += key.get(u) as number; }
    if (u !== source) ns[u] = 'visited';
    push(via.has(u) ? `Add ${lab(u)} through the cheapest edge (cost ${key.get(u)}). Tree weight so far: ${total}.` : `${lab(source)} is the first node of the tree.`, { dist: snap(), list: { title, items: pqItems() } });
    for (const { to, edge, w } of adj.get(u) ?? []) {
      if (inTree.has(to)) continue;
      if (!key.has(to) || w < (key.get(to) as number)) {
        if (via.has(to) && es[via.get(to) as number] === 'look') delete es[via.get(to) as number];
        key.set(to, w); via.set(to, edge); if (ns[to] === undefined) ns[to] = 'frontier';
        es[edge] = 'look';
        push(`Edge ${lab(u)}–${lab(to)} (${w}) is the cheapest known way to reach ${lab(to)}.`, { dist: snap(), list: { title, items: pqItems() } });
      }
    }
  }
  const reached = inTree.size;
  push(reached === nodes.length
    ? `Done: minimum spanning tree has ${reached - 1} edges and total weight ${total}.`
    : `Done: the graph is not connected — Prim only spans the ${reached} node${reached === 1 ? '' : 's'} reachable from ${lab(source)} (weight ${total}).`, { dist: snap(), list: { title, items: [] } });
  return frames;
}
