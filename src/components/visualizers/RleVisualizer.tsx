import { useMemo, useState } from 'react';
import CompressInput, { type Source } from './CompressInput';
import { StepControls, useStepper } from './useStepper';
import { fmtBytes, rleRuns, rleStats, symLabel } from '../../utils/compression';

/* RUN-LENGTH ENCODING — replace a run of identical bytes by (count, byte). Great for long repeats, terrible for varied data. */

const SAMPLES = [
  { label: '🟥 Long runs', text: 'WWWWWWWWWWWWBWWWWWWWWWWWWBBBWWWWWWWWWWWWWWWWWWWWWWWWBWWWWWWWWWWWWWW' },
  { label: '🔤 Plain text', text: 'The quick brown fox jumps over the lazy dog' },
  { label: '🖼️ Pixel row', text: '000000001111000000002222222200000000111100000000' },
];
const MAX_STEPS = 60;
const SHOW = 110;
const PALETTE = ['var(--ac)', 'var(--ap)', 'var(--ao)', 'var(--ag)', 'var(--ak)'];

export default function RleVisualizer() {
  const [src, setSrc] = useState<Source>({ bytes: new Uint8Array(0), name: '', fromFile: false });
  const runs = useMemo(() => rleRuns(src.bytes), [src]);
  const stats = useMemo(() => rleStats(src.bytes), [src]);
  const steps = Math.min(runs.length, MAX_STEPS) + (runs.length > MAX_STEPS ? 1 : 0);
  const st = useStepper(steps, runs);
  const k = st.idx;
  const collapsed = runs.length > MAX_STEPS && k === steps - 1;
  const doneRuns = collapsed ? runs.length : k + 1;
  const cur = collapsed ? null : runs[k];

  const tokens = runs.slice(0, Math.min(doneRuns, 80));
  const textForm = runs.slice(0, Math.min(doneRuns, 40)).map(r => `${r.n}${symLabel(r.b)}`).join('');

  // colour of every byte = colour of its run
  const strip: { b: number; run: number }[] = [];
  for (let r = 0; r < runs.length && strip.length < SHOW; r++) for (let j = 0; j < runs[r].n && strip.length < SHOW; j++) strip.push({ b: runs[r].b, run: r });

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">📏 Run-Length Encoding (RLE)</div>
      <CompressInput defaultText={SAMPLES[0].text} samples={SAMPLES} onChange={setSrc} />

      {src.bytes.length === 0 ? (
        <div className="viz-info sq-msg info">Type some text (or upload a file) above to start.</div>
      ) : (
        <>
          <StepControls st={st} />
          <div className="viz-info sq-msg info" role="status" aria-live="polite">
            {collapsed
              ? `…and the same for the remaining ${runs.length - MAX_STEPS} runs. In total ${src.bytes.length.toLocaleString('en-US')} bytes became ${runs.length.toLocaleString('en-US')} (count, byte) pairs.`
              : cur && `Run ${k + 1}: the byte “${symLabel(cur.b)}” repeats ${cur.n} time${cur.n > 1 ? 's' : ''} in a row → write the pair (${cur.n}, “${symLabel(cur.b)}”) — ${cur.n} byte${cur.n > 1 ? 's' : ''} become 2.${cur.n === 1 ? ' (A lone byte makes the data BIGGER: 1 → 2.)' : ''}`}
          </div>

          <div className="cmp-bytes" aria-label="input bytes">
            {strip.map((s, i) => (
              <span key={i} className={`cmp-byte${cur && s.run === k ? ' hot' : ''}`} style={{ borderColor: PALETTE[s.run % PALETTE.length], color: cur && s.run === k ? 'var(--bg)' : PALETTE[s.run % PALETTE.length], background: cur && s.run === k ? PALETTE[s.run % PALETTE.length] : undefined, opacity: s.run <= (collapsed ? 1e9 : k) ? 1 : 0.45 }}>{symLabel(s.b)}</span>
            ))}
            {src.bytes.length > strip.length && <span className="cmp-dim">… +{(src.bytes.length - strip.length).toLocaleString('en-US')} more</span>}
          </div>

          <div className="cmp-card">
            <div className="cmp-card-t">Output — (count, byte) pairs</div>
            <div className="cmp-pairs">
              {tokens.map((r, i) => (
                <span key={i} className={`cmp-pair${!collapsed && i === k ? ' hot' : ''}`} style={{ borderColor: PALETTE[i % PALETTE.length] }}>
                  <b>{r.n}</b><i>{symLabel(r.b)}</i>
                </span>
              ))}
              {doneRuns > tokens.length && <span className="cmp-dim">… +{(doneRuns - tokens.length).toLocaleString('en-US')} more</span>}
            </div>
            <div className="cmp-textform">As text: <span className="mono">{textForm}{doneRuns > 40 ? '…' : ''}</span></div>
          </div>

          <div className="cmp-stats done">
            <div><small>Original</small><b>{fmtBytes(stats.n)}</b><em>{stats.n.toLocaleString('en-US')} bytes</em></div>
            <div><small>Runs found</small><b>{stats.runs.toLocaleString('en-US')}</b><em>longest run {stats.longest}</em></div>
            <div><small>RLE output</small><b>{fmtBytes(stats.bytesOut)}</b><em>2 bytes per run (count ≤ 255 + byte)</em></div>
            <div><small>Ratio</small><b style={{ color: stats.ratio < 1 ? 'var(--ag)' : 'var(--ak)' }}>{(stats.ratio * 100).toFixed(1)}%</b><em style={{ color: stats.ratio < 1 ? 'var(--ag)' : 'var(--ak)' }}>{stats.ratio < 1 ? `${((1 - stats.ratio) * 100).toFixed(1)}% saved` : `${((stats.ratio - 1) * 100).toFixed(0)}% BIGGER`}</em></div>
            <div><small>Lossless check</small><b style={{ color: stats.verified ? 'var(--ag)' : 'var(--ak)' }}>{stats.verified ? '✔ passed' : '✖ FAILED'}</b><em>decoding gives the exact original</em></div>
            <div className="cmp-wide"><small>When to use it</small><em>RLE shines on long repeats (fax pages, flat-colour images, pixel rows). On normal text almost every run has length 1, so the output is about <b>twice</b> as large — that is why real formats combine it with other steps.</em></div>
          </div>
        </>
      )}
    </div>
  );
}
