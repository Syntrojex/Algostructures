import { useEffect, useRef, useState } from 'react';

/* ──────────────────────────────────────────────────────────────────────────
   HASH TABLE PLAYGROUND — no code panel, just the table.
   Insert / search / delete your own keys (numbers or words), switch between separate chaining and
   linear probing, change the table size and watch collisions happen.
   ────────────────────────────────────────────────────────────────────────── */

type Mode = 'chain' | 'probe';
type Kind = 'info' | 'ok' | 'error';
interface Slot { k: string | null; dead: boolean }
interface Table { M: number; mode: Mode; chain: string[][]; probe: Slot[]; count: number }
interface Frame {
  chain: string[][]; probe: Slot[];
  hiB: number | null;          // bucket / slot being looked at
  hiN: number | null;          // position inside a chain
  trail: number[];             // slots already tried (linear probing)
  good: boolean;               // the frame is a success moment (found / placed)
  bad: boolean;                // the frame is a failure moment
  msg: string; kind: Kind;
}

const SIZES = [5, 7, 11, 13];
const MAX_KEYS = 30;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const empty = (M: number, mode: Mode): Table => ({ M, mode, count: 0, chain: Array.from({ length: M }, () => []), probe: Array.from({ length: M }, () => ({ k: null, dead: false })) });

const isNum = (k: string) => /^-?\d+$/.test(k);
function hashOf(k: string, M: number): { h: number; how: string } {
  if (isNum(k)) {
    const n = Math.abs(parseInt(k, 10));
    return { h: n % M, how: `${k} mod ${M} = ${n % M}` };
  }
  let sum = 0;
  for (const ch of k) sum += ch.charCodeAt(0);
  return { h: sum % M, how: `“${k}” → sum of letter codes = ${sum}, then ${sum} mod ${M} = ${sum % M}` };
}

function load(t: Table) { return t.count / t.M; }

export default function HashPlayground() {
  const [table, setTable] = useState<Table>(() => {
    const t = empty(7, 'chain');
    for (const k of ['10', '15', '22', '8']) putQuiet(t, k);
    return t;
  });
  const tableRef = useRef(table);
  tableRef.current = table;

  const [frames, setFrames] = useState<Frame[]>([]);
  const [idx, setIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(650);
  const [inputVal, setInputVal] = useState('');
  const [msg, setMsg] = useState<{ text: string; kind: Kind }>({ text: 'Type a key (a number or a word) and press Insert. Try 10 and 17 — with 7 buckets they collide in bucket 3.', kind: 'info' });
  const [shake, setShake] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const busy = frames.length > 0 && idx < frames.length - 1;
  const fr = idx >= 0 ? frames[idx] : null;
  const view: Frame = fr ?? { chain: table.chain, probe: table.probe, hiB: null, hiN: null, trail: [], good: false, bad: false, msg: '', kind: 'info' };

  useEffect(() => {
    if (!playing) return;
    if (idx >= frames.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => setIdx(i => i + 1), speed);
    return () => clearTimeout(t);
  }, [playing, idx, frames, speed]);
  useEffect(() => { if (fr) { setMsg({ text: fr.msg, kind: fr.kind }); if (fr.kind === 'error') setShake(n => n + 1); } }, [fr]);

  /** run an operation on a copy of the table; the copy becomes the real table right away, the frames replay how it happened */
  const run = (op: (t: Table, out: Frame[]) => void) => {
    const t = clone(tableRef.current);
    const out: Frame[] = [];
    op(t, out);
    setTable(t); tableRef.current = t;
    if (!out.length) return;
    setFrames(out); setIdx(0); setPlaying(true);
  };

  const keyOf = (): string | null => {
    const k = inputVal.trim();
    if (!k) { setMsg({ text: 'Type a key first (a number like 17 or a word like cat), or press 🎲 Random.', kind: 'error' }); setShake(n => n + 1); inputRef.current?.focus(); return null; }
    if (k.length > 8) { setMsg({ text: 'Keep the key to 8 characters or fewer so it fits in the box.', kind: 'error' }); setShake(n => n + 1); return null; }
    return k;
  };

  const insert = (kk?: string) => {
    const k = kk ?? keyOf(); if (k === null) return;
    run((t, out) => doInsert(t, k, out));
    setInputVal('');
  };
  const random = () => {
    const have = new Set(tableRef.current.mode === 'chain' ? tableRef.current.chain.flat() : tableRef.current.probe.map(s => s.k));
    let v = String(1 + Math.floor(Math.random() * 99)), g = 0;
    while (have.has(v) && g++ < 200) v = String(1 + Math.floor(Math.random() * 99));
    insert(v);
  };
  const search = () => { const k = keyOf(); if (k !== null) run((t, out) => doFind(t, k, out, false)); };
  const remove = () => { const k = keyOf(); if (k !== null) run((t, out) => doFind(t, k, out, true)); };

  const setMode = (m: Mode) => {
    if (m === tableRef.current.mode) return;
    rebuild(tableRef.current.M, m, `Switched to ${m === 'chain' ? 'separate chaining' : 'linear probing'}: all keys were re-inserted into a fresh table.`);
  };
  const setSize = (M: number) => {
    if (M === tableRef.current.M) return;
    rebuild(M, tableRef.current.mode, `Table size is now ${M}: every key must be hashed AGAIN (rehashing), because h(key) = key mod ${M} changed.`);
  };
  const rebuild = (M: number, mode: Mode, text: string) => {
    const keys = keysOf(tableRef.current);
    const t = empty(M, mode);
    const dropped: string[] = [];
    for (const k of keys) { if (!putQuiet(t, k)) dropped.push(k); }
    setTable(t); tableRef.current = t;
    setFrames([]); setIdx(-1); setPlaying(false);
    setMsg({ text: text + (dropped.length ? ` ${dropped.length} key${dropped.length > 1 ? 's' : ''} did not fit (${dropped.join(', ')}) and were dropped — linear probing needs a free slot for every key.` : ''), kind: dropped.length ? 'error' : 'ok' });
  };
  const clear = () => { const t = empty(tableRef.current.M, tableRef.current.mode); setTable(t); tableRef.current = t; setFrames([]); setIdx(-1); setPlaying(false); setMsg({ text: 'The table was cleared.', kind: 'info' }); };
  const skip = () => { setPlaying(false); setIdx(frames.length - 1); };

  const keys = keysOf(table);
  const longest = table.mode === 'chain' ? Math.max(0, ...table.chain.map(c => c.length)) : null;
  const collisions = table.mode === 'chain' ? table.chain.reduce((a, c) => a + Math.max(0, c.length - 1), 0) : null;
  const a = load(table);

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">🧪 Hash Table Playground</div>
      <div className="viz-controls">
        <input ref={inputRef} className="viz-input" placeholder="key" value={inputVal} onChange={e => setInputVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && insert()} maxLength={9} style={{ width: '100px' }} aria-label="key" />
        <button className="viz-btn cyan" onClick={() => insert()}>➕ Insert</button>
        <button className="viz-btn" onClick={search}>🔍 Search</button>
        <button className="viz-btn red" onClick={remove}>🗑 Delete</button>
        <button className="viz-btn" onClick={random}>🎲 Random</button>
        <span className="tp-sep" />
        <button className={`viz-btn ${table.mode === 'chain' ? 'green' : ''}`} onClick={() => setMode('chain')} title="Colliding keys hang in a list off the same bucket">⛓ Chaining</button>
        <button className={`viz-btn ${table.mode === 'probe' ? 'green' : ''}`} onClick={() => setMode('probe')} title="A colliding key walks forward to the next free slot">➡ Linear probing</button>
      </div>
      <div className="viz-controls" style={{ marginTop: 0 }}>
        <span className="tp-speed">table size
          <select className="lab-select" value={table.M} onChange={e => setSize(parseInt(e.target.value, 10))} aria-label="table size">
            {SIZES.map(s => <option key={s} value={s}>{s} buckets</option>)}
          </select>
        </span>
        <button className="viz-btn" onClick={clear}>🔄 Clear</button>
        {busy && <button className="viz-btn primary" onClick={skip}>⏭ Skip animation</button>}
        <span className="tp-speed">speed
          <input type="range" min={150} max={1400} step={50} value={1550 - speed} onChange={e => setSpeed(1550 - parseInt(e.target.value, 10))} aria-label="animation speed" />
        </span>
      </div>

      <div className="viz-stats">
        <span>Keys: <b>{keys.length}</b> / {MAX_KEYS}</span>
        <span>Buckets: <b>{table.M}</b></span>
        <span>Load factor: <b style={{ color: a > 0.75 ? 'var(--ak)' : a > 0.5 ? 'var(--ao)' : 'var(--ag)' }}>{a.toFixed(2)}</b></span>
        {longest !== null && <span>Longest chain: <b style={{ color: 'var(--ap)' }}>{longest}</b></span>}
        {collisions !== null && <span>Collisions: <b style={{ color: collisions ? 'var(--ao)' : 'var(--ag)' }}>{collisions}</b></span>}
      </div>

      <div className="viz-stage hp-stage">
        <div className="hp-formula">h(key) = key mod {table.M} <small>(a word is first turned into a number by adding its letter codes)</small></div>
        <div className="hp-rows">
          {Array.from({ length: table.M }, (_, i) => {
            const isHi = view.hiB === i;
            return (
              <div key={i} className={`hp-row${isHi ? ' hi' : ''}${isHi && view.good ? ' good' : ''}${isHi && view.bad ? ' bad' : ''}`}>
                <div className="hp-idx">{i}</div>
                {table.mode === 'chain' ? (
                  <div className="hp-chain">
                    {view.chain[i].length === 0 && <span className="hp-null">∅</span>}
                    {view.chain[i].map((k, j) => (
                      <span key={j} className="hp-link">
                        {j > 0 && <i className="hp-arrow">→</i>}
                        <span className={`hp-node${isHi && view.hiN === j ? ' hot' : ''}`}>{k}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="hp-chain">
                    <span className={`hp-slot${view.probe[i].k === null && !view.probe[i].dead ? ' free' : ''}${view.probe[i].dead ? ' dead' : ''}${view.trail.includes(i) ? ' tried' : ''}`}>
                      {view.probe[i].dead ? '✖ deleted' : view.probe[i].k ?? 'empty'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div key={shake} className={`viz-info sq-msg ${msg.kind}${msg.kind === 'error' ? ' shake' : ''}`} role="status" aria-live="polite">
        {msg.kind === 'error' ? '⚠ ' : ''}{msg.text}
      </div>
      <div className="tp-hint">
        {table.mode === 'chain'
          ? <>Separate chaining: every bucket holds a list, so a collision just adds a node to that list. Lookups stay fast while chains are short (load factor near or below 1).</>
          : <>Linear probing: a colliding key moves to the next free slot. A deleted slot becomes a <b>tombstone</b> (✖) so searches do not stop too early. Above a load factor of about 0.7 it slows down quickly.</>}
      </div>
    </div>
  );
}

/* ───────────────────────── table logic ───────────────────────── */

function keysOf(t: Table): string[] {
  return t.mode === 'chain' ? t.chain.flat() : t.probe.filter(s => s.k !== null).map(s => s.k as string);
}

/** insert without animation; returns false when there was no room */
function putQuiet(t: Table, k: string): boolean {
  const { h } = hashOf(k, t.M);
  if (t.mode === 'chain') { if (t.chain[h].includes(k)) return true; t.chain[h].push(k); t.count++; return true; }
  for (let s = 0; s < t.M; s++) {
    const i = (h + s) % t.M;
    if (t.probe[i].k === k) return true;
    if (t.probe[i].k === null) { t.probe[i] = { k, dead: false }; t.count++; return true; }
  }
  return false;
}

function frame(t: Table, p: Partial<Frame> & { msg: string }): Frame {
  return { chain: clone(t.chain), probe: clone(t.probe), hiB: null, hiN: null, trail: [], good: false, bad: false, kind: 'info', ...p };
}

function doInsert(t: Table, k: string, out: Frame[]) {
  const { h, how } = hashOf(k, t.M);
  if (keysOf(t).length >= MAX_KEYS) { out.push(frame(t, { msg: `The playground holds at most ${MAX_KEYS} keys. Delete something or press Clear.`, kind: 'error' })); return; }
  out.push(frame(t, { hiB: h, msg: `insert(${k}): hash → ${how}. Go to bucket ${h}.` }));

  if (t.mode === 'chain') {
    const chain = t.chain[h];
    for (let j = 0; j < chain.length; j++) {
      if (chain[j] === k) { out.push(frame(t, { hiB: h, hiN: j, bad: true, kind: 'error', msg: `${k} is already in bucket ${h} — a hash table stores each key once, so nothing was inserted.` })); return; }
      out.push(frame(t, { hiB: h, hiN: j, msg: `Bucket ${h} already holds ${chain[j]} — ${chain[j]} ≠ ${k}, keep walking the chain.` }));
    }
    const collided = chain.length > 0;
    chain.push(k); t.count++;
    out.push(frame(t, { hiB: h, hiN: chain.length - 1, good: true, kind: 'ok', msg: collided ? `COLLISION: bucket ${h} was not empty. ${k} is added to the END of its chain (length ${chain.length}).` : `Bucket ${h} was empty → ${k} goes straight in. No collision.` }));
    return;
  }

  const trail: number[] = [];
  for (let s = 0; s < t.M; s++) {
    const i = (h + s) % t.M;
    const slot = t.probe[i];
    if (slot.k === k) { out.push(frame(t, { hiB: i, trail, bad: true, kind: 'error', msg: `${k} is already in slot ${i} — nothing was inserted.` })); return; }
    if (slot.k === null) {
      t.probe[i] = { k, dead: false }; t.count++;
      out.push(frame(t, { hiB: i, trail, good: true, kind: 'ok', msg: s === 0 ? `Slot ${i} is ${slot.dead ? 'a tombstone — it can be reused' : 'empty'} → ${k} is placed. No collision.` : `Found a free slot after ${s} step${s > 1 ? 's' : ''}: ${k} is placed in slot ${i}.` }));
      return;
    }
    trail.push(i);
    out.push(frame(t, { hiB: i, trail: [...trail], bad: true, msg: `Slot ${i} is taken by ${slot.k} → COLLISION, probe the next slot: (${i} + 1) mod ${t.M} = ${(i + 1) % t.M}.` }));
  }
  out.push(frame(t, { trail, bad: true, kind: 'error', msg: `Every slot is full — ${k} cannot be inserted. Pick a larger table size or delete a key.` }));
}

function doFind(t: Table, k: string, out: Frame[], del: boolean) {
  const { h, how } = hashOf(k, t.M);
  const verb = del ? 'delete' : 'search';
  out.push(frame(t, { hiB: h, msg: `${verb}(${k}): hash → ${how}. Look in bucket ${h}.` }));

  if (t.mode === 'chain') {
    const chain = t.chain[h];
    for (let j = 0; j < chain.length; j++) {
      if (chain[j] === k) {
        if (del) {
          out.push(frame(t, { hiB: h, hiN: j, good: true, msg: `Found ${k} (node ${j + 1} of the chain) → unlink it.` }));
          chain.splice(j, 1); t.count--;
          out.push(frame(t, { hiB: h, good: true, kind: 'ok', msg: `${k} was removed from bucket ${h}.` }));
        } else out.push(frame(t, { hiB: h, hiN: j, good: true, kind: 'ok', msg: `Found ${k} after checking ${j + 1} node${j ? 's' : ''} of the chain.` }));
        return;
      }
      out.push(frame(t, { hiB: h, hiN: j, msg: `${chain[j]} ≠ ${k} → next node.` }));
    }
    out.push(frame(t, { hiB: h, bad: true, kind: 'error', msg: chain.length ? `Reached the end of the chain: ${k} is NOT in the table.` : `Bucket ${h} is empty: ${k} is NOT in the table.` }));
    return;
  }

  const trail: number[] = [];
  for (let s = 0; s < t.M; s++) {
    const i = (h + s) % t.M;
    const slot = t.probe[i];
    if (slot.k === k) {
      if (del) {
        t.probe[i] = { k: null, dead: true }; t.count--;
        out.push(frame(t, { hiB: i, trail, good: true, kind: 'ok', msg: `Found ${k} in slot ${i} → mark it as a TOMBSTONE (✖), not simply empty, so other keys behind it can still be found.` }));
      } else out.push(frame(t, { hiB: i, trail, good: true, kind: 'ok', msg: `Found ${k} in slot ${i}${s ? ` after ${s} extra probe${s > 1 ? 's' : ''}` : ''}.` }));
      return;
    }
    if (slot.k === null && !slot.dead) { out.push(frame(t, { hiB: i, trail, bad: true, kind: 'error', msg: `Slot ${i} is truly empty — ${k} would have been placed here or earlier, so it is NOT in the table.` })); return; }
    trail.push(i);
    out.push(frame(t, { hiB: i, trail: [...trail], msg: slot.dead ? `Slot ${i} is a tombstone → keep probing.` : `Slot ${i} holds ${slot.k} ≠ ${k} → probe the next slot.` }));
  }
  out.push(frame(t, { trail, bad: true, kind: 'error', msg: `Looked at every slot: ${k} is NOT in the table.` }));
}
