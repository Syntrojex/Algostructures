/* ──────────────────────────────────────────────────────────────────────────
   Data-compression engines for the visualizers (Huffman, run-length, LZW).
   Pure functions: they take the raw BYTES of the text / uploaded file and return
   (a) a list of animation frames and (b) honest statistics computed on the WHOLE input.
   Every result is round-trip checked (decode → compare) so the numbers shown are real.
   ────────────────────────────────────────────────────────────────────────── */

/** how a byte is written in the UI: printable ASCII as itself, space / newline / tab as symbols, everything else as hex */
export function symLabel(b: number): string {
  if (b === 32) return '␣';
  if (b === 10) return '↵';
  if (b === 13) return '⏎';
  if (b === 9) return '⇥';
  if (b > 32 && b < 127) return String.fromCharCode(b);
  return b.toString(16).toUpperCase().padStart(2, '0');
}

export const fmtBytes = (n: number): string =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;

export const fmtBits = (bits: number): string => `${bits.toLocaleString('en-US')} bits`;

/* ═══════════════════════════ HUFFMAN ═══════════════════════════ */

export interface HNode {
  id: number;
  w: number;
  sym: number | null;          // byte value for a leaf, null for an internal node
  l: HNode | null;
  r: HNode | null;
  order: number;               // tie-break: older nodes win, so the result is deterministic
}

export interface HuffFrame {
  phase: 'count' | 'queue' | 'merge' | 'codes' | 'encode' | 'done';
  title: string;
  msg: string;
  counts: [number, number][];  // symbol → count so far (in first-seen order while counting, by frequency afterwards)
  scan: number;                // index of the byte being looked at (count / encode phases), -1 otherwise
  forest: HNode[];             // the priority queue / the trees built so far, smallest first
  hi: number[];                // node ids to highlight
  codes: Record<number, string> | null;   // symbol → code, revealed so far
  stream: string;              // bits written so far (display only — capped)
  streamSyms: number;          // how many input bytes the stream covers
}

export interface HuffStats {
  n: number;
  distinct: number;
  origBits: number;
  payloadBits: number;
  tableBits: number;
  totalBits: number;
  ratio: number;               // compressed / original
  avgLen: number;
  entropy: number;
  verified: boolean;           // decode(encode(x)) === x, on the first VERIFY_LIMIT bytes
  verifiedBytes: number;
  codes: { sym: number; freq: number; code: string }[];
  root: HNode | null;
}

export const HUFF_STREAM_CAP = 640;   // bits shown in the stream box
const VERIFY_LIMIT = 20000;

export function huffmanStats(data: Uint8Array): HuffStats {
  const n = data.length;
  const freq = new Array<number>(256).fill(0);
  for (let i = 0; i < n; i++) freq[data[i]]++;
  const { root, codes } = buildTree(freq);
  const list: { sym: number; freq: number; code: string }[] = [];
  for (let s = 0; s < 256; s++) if (freq[s]) list.push({ sym: s, freq: freq[s], code: codes[s] });
  list.sort((a, b) => b.freq - a.freq || a.sym - b.sym);
  const payloadBits = list.reduce((a, e) => a + e.freq * e.code.length, 0);
  const tableBits = n === 0 ? 0 : 16 + list.length * 16;   // header + (symbol, code length) per distinct byte — enough to rebuild a canonical code
  const origBits = n * 8;
  let entropy = 0;
  for (const e of list) { const p = e.freq / n; entropy -= p * Math.log2(p); }

  // round trip on a prefix
  const m = Math.min(n, VERIFY_LIMIT);
  let verified = true;
  if (m > 0) {
    const parts: string[] = [];
    for (let i = 0; i < m; i++) parts.push(codes[data[i]]);
    const back = huffmanDecode(parts.join(''), root, m);
    for (let i = 0; i < m; i++) if (back[i] !== data[i]) { verified = false; break; }
  }
  const totalBits = payloadBits + tableBits;
  return {
    n, distinct: list.length, origBits, payloadBits, tableBits, totalBits,
    ratio: origBits ? totalBits / origBits : 1,
    avgLen: n ? payloadBits / n : 0,
    entropy, verified, verifiedBytes: m, codes: list, root,
  };
}

let hid = 0;

function buildTree(freq: number[]): { root: HNode | null; codes: Record<number, string> } {
  const leaves: HNode[] = [];
  let order = 0;
  for (let s = 0; s < 256; s++) if (freq[s]) leaves.push({ id: hid++, w: freq[s], sym: s, l: null, r: null, order: order++ });
  const codes: Record<number, string> = {};
  if (!leaves.length) return { root: null, codes };
  const pq = [...leaves];
  const cmp = (a: HNode, b: HNode) => a.w - b.w || a.order - b.order;
  pq.sort(cmp);
  while (pq.length > 1) {
    const a = pq.shift()!, b = pq.shift()!;
    const p: HNode = { id: hid++, w: a.w + b.w, sym: null, l: a, r: b, order: order++ };
    let i = 0;
    while (i < pq.length && cmp(pq[i], p) < 0) i++;
    pq.splice(i, 0, p);
  }
  const root = pq[0];
  assignCodes(root, '', codes);
  return { root, codes };
}

export function assignCodes(node: HNode | null, prefix: string, out: Record<number, string>) {
  if (!node) return;
  if (node.sym !== null) { out[node.sym] = prefix === '' ? '0' : prefix; return; }
  assignCodes(node.l, prefix + '0', out);
  assignCodes(node.r, prefix + '1', out);
}

export function huffmanDecode(bits: string, root: HNode | null, count: number): number[] {
  const out: number[] = [];
  if (!root) return out;
  if (root.sym !== null) { for (let i = 0; i < count; i++) out.push(root.sym); return out; }   // one distinct byte: code "0"
  let cur: HNode = root;
  for (let i = 0; i < bits.length && out.length < count; i++) {
    cur = (bits[i] === '0' ? cur.l : cur.r)!;
    if (cur.sym !== null) { out.push(cur.sym); cur = root; }
  }
  return out;
}

export function huffmanFrames(data: Uint8Array): HuffFrame[] {
  const n = data.length;
  if (n === 0) return [];
  const frames: HuffFrame[] = [];
  const blank = (): HuffFrame => ({
    phase: 'count', title: '', msg: '', counts: [], scan: -1, forest: [], hi: [], codes: null, stream: '', streamSyms: 0,
  });

  /* 1 ─ count */
  const seen: number[] = [];
  const cnt = new Array<number>(256).fill(0);
  const snapCounts = (): [number, number][] => seen.map(s => [s, cnt[s]] as [number, number]);
  const walk = Math.min(n, 28);
  for (let i = 0; i < walk; i++) {
    const b = data[i];
    if (!cnt[b]) seen.push(b);
    cnt[b]++;
    frames.push({ ...blank(), phase: 'count', title: '1 · Count', scan: i, counts: snapCounts(),
      msg: `Read byte ${i + 1} = “${symLabel(b)}” → its counter is now ${cnt[b]}.` });
  }
  if (n > walk) {
    for (let i = walk; i < n; i++) { const b = data[i]; if (!cnt[b]) seen.push(b); cnt[b]++; }
    frames.push({ ...blank(), phase: 'count', title: '1 · Count', scan: n - 1, counts: snapCounts(),
      msg: `…and the same for the remaining ${n - walk} bytes. All ${n} bytes counted: ${seen.length} different symbol${seen.length > 1 ? 's' : ''}.` });
  }

  /* 2 ─ priority queue of leaves */
  const freqArr = cnt.slice();
  let order = 0;
  const leaves: HNode[] = [];
  for (let s = 0; s < 256; s++) if (freqArr[s]) leaves.push({ id: hid++, w: freqArr[s], sym: s, l: null, r: null, order: order++ });
  const cmp = (a: HNode, b: HNode) => a.w - b.w || a.order - b.order;
  let pq = [...leaves].sort(cmp);
  const byFreq = (): [number, number][] => pq.map(x => [x.sym as number, x.w] as [number, number]);
  const countsSorted: [number, number][] = [...leaves].sort(cmp).map(x => [x.sym as number, x.w] as [number, number]);
  frames.push({ ...blank(), phase: 'queue', title: '2 · Priority queue', counts: countsSorted, forest: pq,
    msg: `Every symbol becomes a leaf node whose weight is its count. They go into a min-priority queue — smallest weight first.` });
  void byFreq;

  /* 3 ─ merge the two smallest until one tree is left */
  if (pq.length === 1) {
    frames.push({ ...blank(), phase: 'merge', title: '3 · Merge', counts: countsSorted, forest: pq, hi: [pq[0].id],
      msg: `Only one distinct symbol, so there is nothing to merge. The tree is a single leaf and its code is “0” (1 bit per byte).` });
  }
  let step = 0;
  while (pq.length > 1) {
    const a = pq[0], b = pq[1];
    step++;
    frames.push({ ...blank(), phase: 'merge', title: `3 · Merge #${step}`, counts: countsSorted, forest: pq, hi: [a.id, b.id],
      msg: `Take the two SMALLEST nodes: ${nodeName(a)} (${a.w}) and ${nodeName(b)} (${b.w}).` });
    const p: HNode = { id: hid++, w: a.w + b.w, sym: null, l: a, r: b, order: order++ };
    const rest = pq.slice(2);
    let i = 0;
    while (i < rest.length && cmp(rest[i], p) < 0) i++;
    rest.splice(i, 0, p);
    pq = rest;
    frames.push({ ...blank(), phase: 'merge', title: `3 · Merge #${step}`, counts: countsSorted, forest: pq, hi: [p.id],
      msg: `Join them under a new parent with weight ${a.w} + ${b.w} = ${p.w} and put it back into the queue.${pq.length === 1 ? ' One tree left — that is the Huffman tree.' : ''}` });
  }
  const root = pq[0];

  /* 4 ─ read the codes off the tree */
  const codes: Record<number, string> = {};
  assignCodes(root, '', codes);
  const leafOrder: HNode[] = [];
  (function dfs(x: HNode | null) { if (!x) return; if (x.sym !== null) leafOrder.push(x); dfs(x.l); dfs(x.r); })(root);
  const shown: Record<number, string> = {};
  const perFrame = Math.max(1, Math.ceil(leafOrder.length / 30));
  for (let i = 0; i < leafOrder.length; i += perFrame) {
    const chunk = leafOrder.slice(i, i + perFrame);
    for (const lf of chunk) shown[lf.sym as number] = codes[lf.sym as number];
    const last = chunk[chunk.length - 1];
    frames.push({ ...blank(), phase: 'codes', title: '4 · Codes', counts: countsSorted, forest: [root], hi: chunk.map(c => c.id), codes: { ...shown },
      msg: chunk.length === 1
        ? `Walk from the root to “${symLabel(last.sym as number)}”: left = 0, right = 1 → code ${codes[last.sym as number]} (${codes[last.sym as number].length} bit${codes[last.sym as number].length > 1 ? 's' : ''}). Frequent symbols sit near the root, so they get SHORT codes.`
        : `Reading the next ${chunk.length} leaves: left edge = 0, right edge = 1.` });
  }

  /* 5 ─ encode */
  let stream = '';
  const encWalk = Math.min(n, 30);
  for (let i = 0; i < encWalk; i++) {
    const b = data[i];
    stream += codes[b];
    frames.push({ ...blank(), phase: 'encode', title: '5 · Encode', scan: i, counts: countsSorted, forest: [root], hi: [], codes, stream: capStream(stream), streamSyms: i + 1,
      msg: `“${symLabel(b)}” → ${codes[b]}   (${8} bits became ${codes[b].length})` });
  }
  let streamAll = stream;
  for (let i = encWalk; i < n && streamAll.length < HUFF_STREAM_CAP + 64; i++) streamAll += codes[data[i]];
  if (n > encWalk) {
    frames.push({ ...blank(), phase: 'encode', title: '5 · Encode', scan: n - 1, counts: countsSorted, forest: [root], hi: [], codes, stream: capStream(streamAll), streamSyms: n,
      msg: `Every remaining byte is replaced by its code and the bits are glued together (the box shows the first ${HUFF_STREAM_CAP} bits).` });
  }

  const st = huffmanStats(data);
  frames.push({ ...blank(), phase: 'done', title: '✔ Result', scan: -1, counts: countsSorted, forest: [root], hi: [], codes, stream: capStream(streamAll), streamSyms: n,
    msg: `The data itself shrank from ${fmtBits(st.origBits)} to ${fmtBits(st.payloadBits)} (${(st.payloadBits / st.origBits * 100).toFixed(1)}%). `
      + (st.ratio < 1
        ? `Even after adding the ${fmtBits(st.tableBits)} code table the file is ${(100 - st.ratio * 100).toFixed(1)}% smaller.`
        : `But the ${fmtBits(st.tableBits)} code table has to be stored too, so for an input this small the total (${fmtBits(st.totalBits)}) is NOT smaller. Try a longer text.`) });
  return frames;
}

const capStream = (s: string) => (s.length > HUFF_STREAM_CAP ? s.slice(0, HUFF_STREAM_CAP) : s);
const nodeName = (x: HNode) => (x.sym !== null ? `“${symLabel(x.sym)}”` : 'subtree');

/* ───────── tree layout for drawing (also used by the forest view) ───────── */
export interface LNode { node: HNode; x: number; y: number }
export interface LEdge { from: LNode; to: LNode; bit: '0' | '1' }

export function layoutForest(roots: HNode[]): { nodes: LNode[]; edges: LEdge[]; cols: number; depth: number } {
  const nodes: LNode[] = [], edges: LEdge[] = [];
  let col = 0, depth = 0;
  const place = (n: HNode, d: number): LNode => {
    depth = Math.max(depth, d);
    if (!n.l && !n.r) { const me = { node: n, x: col++, y: d }; nodes.push(me); return me; }
    const kids: LNode[] = [];
    if (n.l) kids.push(place(n.l, d + 1));
    if (n.r) kids.push(place(n.r, d + 1));
    const x = (kids[0].x + kids[kids.length - 1].x) / 2;
    const me = { node: n, x, y: d };
    nodes.push(me);
    if (n.l) edges.push({ from: me, to: kids[0], bit: '0' });
    if (n.r) edges.push({ from: me, to: kids[kids.length - 1], bit: '1' });
    return me;
  };
  roots.forEach((r, i) => { if (i > 0) col += 0.6; place(r, 0); });
  return { nodes, edges, cols: Math.max(col, 1), depth };
}

export function leafCount(n: HNode | null): number {
  if (!n) return 0;
  if (!n.l && !n.r) return 1;
  return leafCount(n.l) + leafCount(n.r);
}

/* ═══════════════════════════ RUN-LENGTH ENCODING ═══════════════════════════ */

export interface Run { b: number; n: number; start: number }

export function rleRuns(data: Uint8Array): Run[] {
  const runs: Run[] = [];
  for (let i = 0; i < data.length; ) {
    let j = i;
    while (j < data.length && data[j] === data[i] && j - i < 255) j++;   // a run is capped at 255 so its length fits in ONE byte
    runs.push({ b: data[i], n: j - i, start: i });
    i = j;
  }
  return runs;
}

export function rleDecode(runs: Run[]): number[] {
  const out: number[] = [];
  for (const r of runs) for (let k = 0; k < r.n; k++) out.push(r.b);
  return out;
}

export interface RleStats { n: number; runs: number; bytesOut: number; ratio: number; longest: number; verified: boolean }

export function rleStats(data: Uint8Array): RleStats {
  const runs = rleRuns(data);
  const back = rleDecode(runs);
  let ok = back.length === data.length;
  for (let i = 0; ok && i < data.length; i++) if (back[i] !== data[i]) ok = false;
  return {
    n: data.length, runs: runs.length, bytesOut: runs.length * 2,
    ratio: data.length ? (runs.length * 2) / data.length : 1,
    longest: runs.reduce((m, r) => Math.max(m, r.n), 0),
    verified: ok,
  };
}

/* ═══════════════════════════ LZW ═══════════════════════════ */

export interface LzwFrame {
  i: number;                 // index of the byte just read
  c: number;                 // that byte
  w: string;                 // current phrase BEFORE reading c (as labels)
  extended: boolean;         // true → w + c was already known, so the phrase just grows
  emitted: number | null;    // code written this step
  emittedStr: string;        // the phrase that code stands for
  added: number | null;      // new dictionary code created this step
  addedStr: string;
  outLen: number;            // how many codes of `outputs` exist after this step
  dictLen: number;           // how many entries of `entries` exist after this step
  msg: string;
  flush?: boolean;
}

export interface LzwResult {
  frames: LzwFrame[];
  outputs: { code: number; str: string; bits: number }[];      // only the first FRAME_BYTES worth are given a display string
  entries: { code: number; str: string }[];                    // dictionary additions (first ones)
  stats: { n: number; codes: number; bitsOut: number; ratio: number; dictSize: number; verified: boolean };
}

const LZW_FRAME_BYTES = 120;
const MAX_CODES = 4096;

const lab = (s: string) => Array.from(s, ch => symLabel(ch.charCodeAt(0))).join('');

export function lzw(data: Uint8Array): LzwResult {
  const n = data.length;
  const dict = new Map<string, number>();
  for (let i = 0; i < 256; i++) dict.set(String.fromCharCode(i), i);
  let next = 256;
  const codesAll: number[] = [];
  const widths: number[] = [];
  const frames: LzwFrame[] = [];
  const outputs: { code: number; str: string; bits: number }[] = [];
  const entries: { code: number; str: string }[] = [];
  const widthFor = (size: number) => Math.min(12, Math.max(9, Math.ceil(Math.log2(Math.max(2, size)))));
  let w = '';
  let bitsOut = 0;

  for (let i = 0; i < n; i++) {
    const ch = String.fromCharCode(data[i]);
    const wc = w + ch;
    const track = i < LZW_FRAME_BYTES;
    if (dict.has(wc)) {
      if (track) frames.push({ i, c: data[i], w: lab(w), extended: true, emitted: null, emittedStr: '', added: null, addedStr: '', outLen: outputs.length, dictLen: entries.length,
        msg: w === '' ? `Start a phrase with “${symLabel(data[i])}”.` : `“${lab(wc)}” is already in the dictionary → keep growing the phrase.` });
      w = wc;
    } else {
      const code = dict.get(w)!;
      const bits = widthFor(next);
      codesAll.push(code); widths.push(bits); bitsOut += bits;
      if (track) outputs.push({ code, str: lab(w), bits });
      let added: number | null = null;
      if (next < MAX_CODES) { dict.set(wc, next); added = next; if (track) entries.push({ code: next, str: lab(wc) }); next++; }
      if (track) frames.push({ i, c: data[i], w: lab(w), extended: false, emitted: code, emittedStr: lab(w), added, addedStr: added === null ? '' : lab(wc), outLen: outputs.length, dictLen: entries.length,
        msg: `“${lab(wc)}” is NEW → write the code of “${lab(w)}” (${code}), ${added === null ? 'the dictionary is full (4096) so nothing is added' : `store “${lab(wc)}” as code ${added}`}, and restart the phrase from “${symLabel(data[i])}”.` });
      w = ch;
    }
  }
  if (n > 0 && w !== '') {
    const code = dict.get(w)!;
    const bits = widthFor(next);
    codesAll.push(code); widths.push(bits); bitsOut += bits;
    if (n <= LZW_FRAME_BYTES) outputs.push({ code, str: lab(w), bits });
    if (n <= LZW_FRAME_BYTES) frames.push({ i: n - 1, c: data[n - 1], w: lab(w), extended: false, emitted: code, emittedStr: lab(w), added: null, addedStr: '', outLen: outputs.length, dictLen: entries.length, flush: true,
      msg: `End of input: write the code of the last phrase “${lab(w)}” (${code}).` });
  }

  // decode the WHOLE code stream and compare → proof the numbers are for a lossless result
  const back = lzwDecode(codesAll);
  let verified = back.length === n;
  for (let i = 0; verified && i < n; i++) if (back[i] !== data[i]) verified = false;

  const origBits = n * 8;
  return {
    frames, outputs, entries,
    stats: { n, codes: codesAll.length, bitsOut, ratio: origBits ? bitsOut / origBits : 1, dictSize: next, verified },
  };
}

export function lzwDecode(codes: number[]): number[] {
  const out: number[] = [];
  if (!codes.length) return out;
  const table: number[][] = [];
  for (let i = 0; i < 256; i++) table.push([i]);
  let prev = table[codes[0]];
  out.push(...prev);
  for (let k = 1; k < codes.length; k++) {
    const c = codes[k];
    const cur = c < table.length ? table[c] : [...prev, prev[0]];   // the classic “code not in table yet” case
    out.push(...cur);
    if (table.length < MAX_CODES) table.push([...prev, cur[0]]);
    prev = cur;
  }
  return out;
}
