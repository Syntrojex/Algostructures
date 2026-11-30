import { useEffect, useMemo, useRef, useState } from 'react';
import { TreeView } from './ClassLab';
import { treePlayLab } from '../../labs/avlLab';
import type { LabStep, TreeSnap } from '../../labs/core';

/* ──────────────────────────────────────────────────────────────────────────
   TREE PLAYGROUND — no code panel, just the tree.
   Build any tree yourself (autoBalance OFF = plain BST, any shape), switch AVL on, click a node to rotate it,
   or press “Fix tree” and watch the LL / RR / LR / RL case being detected and rotated.
   It reuses the AVL engine (labs/avlLab.ts) and the same animated tree drawing as the Class Labs.
   ────────────────────────────────────────────────────────────────────────── */

const MAX_NODES = 31;
type Kind = 'info' | 'ok' | 'error';
const clone = <T,>(v: T): T => { try { return structuredClone(v); } catch { return JSON.parse(JSON.stringify(v)); } };

export default function TreePlayground() {
  const lab = treePlayLab;
  const stateRef = useRef<any>(null);
  if (stateRef.current === null) stateRef.current = lab.init();

  const [steps, setSteps] = useState<LabStep[]>([]);
  const [idx, setIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(700);
  const [inputVal, setInputVal] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; kind: Kind }>({
    text: 'Type a number and press Insert to grow the tree. AVL is ON: every insert keeps the tree balanced. Switch it OFF to build any shape you like.',
    kind: 'info',
  });
  const [shake, setShake] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const busy = steps.length > 0 && idx < steps.length - 1;
  const current = idx >= 0 && steps[idx] ? steps[idx] : null;
  const snap = (current ? current.snap : lab.snapshot(stateRef.current)) as TreeSnap;

  /* autoplay — a rotation step waits for its slow swing to finish */
  useEffect(() => {
    if (!playing) return;
    if (idx >= steps.length - 1) { setPlaying(false); return; }
    const cur = steps[idx];
    const swinging = !!(cur && (cur.snap as TreeSnap).swing);
    const t = setTimeout(() => setIdx(i => i + 1), swinging ? Math.max(speed, Math.round(Math.max(Math.min(700, speed * 0.75), 1500) + 450)) : speed);
    return () => clearTimeout(t);
  }, [playing, idx, steps, speed]);

  /* show what is happening in the message line */
  useEffect(() => { if (current) setMsg({ text: current.note, kind: 'info' }); }, [current]);

  /* a selected node that no longer exists is forgotten */
  useEffect(() => {
    if (selected !== null && !snap.nodes.some(n => n.id === selected)) setSelected(null);
  }, [snap, selected]);

  const say = (text: string, kind: Kind) => { setMsg({ text, kind }); if (kind === 'error') setShake(n => n + 1); };

  const run = (op: string, args: Record<string, number> = {}) => {
    // A new command while an animation is still playing simply replaces it: the data already holds the
    // finished result, so the old animation is dropped and the new one starts from there.
    const next = clone(stateRef.current);
    let produced: LabStep[] = [];
    try { produced = lab.run(next, op, args); } catch { produced = []; }
    if (!produced.length) return false;
    stateRef.current = next;
    setSteps(produced); setIdx(0); setPlaying(true);
    return true;
  };

  const finalSnap = lab.snapshot(stateRef.current) as TreeSnap;   // the tree as it will look once the running animation ends
  const sizeNow = finalSnap.nodes.length;
  const auto = snap.chip?.tone !== 'off';

  const insert = (raw: string) => {
    const v = raw.trim();
    if (!/^-?\d{1,3}$/.test(v)) { say('Type a whole number (up to 3 digits) first, or press 🎲 Random. Nothing was inserted.', 'error'); inputRef.current?.focus(); return; }
    if (sizeNow >= MAX_NODES) { say(`The playground holds at most ${MAX_NODES} nodes so the tree stays readable. Delete something or press Clear.`, 'error'); return; }
    if (run('insert', { value: parseInt(v, 10) })) setInputVal('');
  };
  const randomInsert = () => {
    const have = new Set(finalSnap.nodes.map(n => n.value));
    let v = 1 + Math.floor(Math.random() * 99), guard = 0;
    while (have.has(v) && guard++ < 200) v = 1 + Math.floor(Math.random() * 99);
    insert(String(v));
  };
  const remove = () => {
    const raw = inputVal.trim();
    if (selected !== null) { const n = finalSnap.nodes.find(x => x.id === selected); if (n) { run('remove', { value: n.value }); return; } }
    if (!/^-?\d{1,3}$/.test(raw)) { say('To delete: click a node, or type its value in the box, then press Delete.', 'error'); return; }
    run('remove', { value: parseInt(raw, 10) });
  };
  const rotate = (dir: 'L' | 'R') => {
    const n = selected === null ? null : finalSnap.nodes.find(x => x.id === selected);
    if (!n) { say('Click a node in the tree first (it gets a white dashed ring) — then press Rotate.', 'error'); return; }
    if (dir === 'R' ? n.l === null : n.r === null) {
      say(`Node ${n.value} has no ${dir === 'R' ? 'left' : 'right'} child, so a ${dir === 'R' ? 'right' : 'left'} rotation has nothing to bring up. Try the other direction or another node.`, 'error');
      return;
    }
    run(dir === 'R' ? 'rotRight' : 'rotLeft', { value: n.value });
  };
  const skip = () => { setPlaying(false); setIdx(steps.length - 1); };
  const clear = () => {
    stateRef.current = { ...lab.init() };
    setSteps([]); setIdx(-1); setPlaying(false); setSelected(null);
    say('The tree was cleared (AVL is ON again).', 'info');
  };

  const height = snap.root !== null && snap.heights ? snap.heights[snap.root] ?? 0 : 0;
  const bad = snap.badBadges?.length ?? 0;
  const rootVal = snap.root !== null ? snap.nodes.find(n => n.id === snap.root)?.value : undefined;
  const animMs = useMemo(() => Math.max(0, Math.min(700, Math.round(speed * 0.75))), [speed]);

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">🧪 Tree Playground</div>

      <div className="viz-controls">
        <input
          ref={inputRef}
          className="viz-input"
          placeholder="value"
          value={inputVal}
          onChange={e => setInputVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && insert(inputVal)}
          maxLength={4}
          inputMode="numeric"
          style={{ width: '90px' }}
          aria-label="value to insert"
        />
        <button className="viz-btn cyan" onClick={() => insert(inputVal)}>➕ Insert</button>
        <button className="viz-btn" onClick={randomInsert} title="Insert a random number">🎲 Random</button>
        <button className="viz-btn red" onClick={remove} title="Deletes the selected node (or the value typed in the box)">🗑 Delete</button>
        <span className="tp-sep" />
        <button className={`viz-btn ${auto ? 'green' : ''}`} onClick={() => run(auto ? 'modeBst' : 'modeAvl')} title="AVL ON: every insert / delete rotates by itself. OFF: plain BST, any shape.">
          ⚖ AVL: {auto ? 'ON' : 'OFF'}
        </button>
        <button className="viz-btn cyan" onClick={() => run('balanceAll')}>🔧 Fix tree</button>
        <span className="tp-sep" />
        <button className="viz-btn" onClick={() => rotate('L')} title="Rotate the selected node LEFT">↺ Rotate left</button>
        <button className="viz-btn" onClick={() => rotate('R')} title="Rotate the selected node RIGHT">↻ Rotate right</button>
      </div>

      <div className="viz-controls" style={{ marginTop: 0 }}>
        <button className="viz-btn" onClick={() => run('random', { n: 7 })}>🌱 Random tree</button>
        <button className="viz-btn" onClick={clear}>🔄 Clear</button>
        {busy && <button className="viz-btn primary" onClick={skip}>⏭ Skip animation</button>}
        <span className="tp-speed">
          speed
          <input type="range" min={150} max={1600} step={50} value={1750 - speed} onChange={e => setSpeed(1750 - parseInt(e.target.value, 10))} aria-label="animation speed" />
        </span>
      </div>

      <div className="viz-stats">
        <span>Nodes: <b>{sizeNow}</b> / {MAX_NODES}</span>
        <span>Height: <b>{height}</b></span>
        <span>Root: <b style={{ color: 'var(--ap)' }}>{rootVal ?? 'N/A'}</b></span>
        <span>Balanced: <b style={{ color: bad === 0 ? 'var(--ag)' : 'var(--ak)' }}>{bad === 0 ? 'yes' : `no (${bad} node${bad > 1 ? 's' : ''})`}</b></span>
        <span>Selected: <b style={{ color: 'var(--ap)' }}>{selected !== null ? snap.nodes.find(n => n.id === selected)?.value ?? '—' : '—'}</b></span>
      </div>

      <div className="viz-stage tp-stage">
        <TreeView s={snap} animMs={animMs} maxScale={0.95} hideCode selectedId={selected} onNodeClick={id => setSelected(s => (s === id ? null : id))} />
      </div>

      <div key={shake} className={`viz-info sq-msg ${msg.kind}${msg.kind === 'error' ? ' shake' : ''}`} role="status" aria-live="polite">
        {msg.kind === 'error' ? '⚠ ' : ''}{msg.text}
      </div>
      <div className="tp-hint">Click a node to select it (click again to un-select), then rotate or delete it. Each node shows its <b>height</b> and a balance-factor chip <b>bf</b>: green 0, amber ±1, red ±2 = unbalanced.</div>
    </div>
  );
}
