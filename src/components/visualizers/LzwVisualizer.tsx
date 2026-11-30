import { useMemo, useState } from 'react';
import CompressInput, { type Source } from './CompressInput';
import { StepControls, useStepper } from './useStepper';
import { fmtBits, fmtBytes, lzw, symLabel } from '../../utils/compression';

/* LZW — the dictionary compressor behind GIF and Unix `compress`: the dictionary is built while reading and never stored. */

const SAMPLES = [
  { label: '🔁 Repeating', text: 'TOBEORNOTTOBEORTOBEORNOT' },
  { label: '📝 Sentence', text: 'she sells sea shells by the sea shore, the shells she sells are sea shells for sure' },
  { label: '🟦 ababab…', text: 'abababababababababababababababab' },
];
const SHOW = 120;

export default function LzwVisualizer() {
  const [src, setSrc] = useState<Source>({ bytes: new Uint8Array(0), name: '', fromFile: false });
  const res = useMemo(() => lzw(src.bytes), [src]);
  const st = useStepper(res.frames.length, res);
  const f = res.frames[st.idx];
  const s = res.stats;
  const animBytes = Math.min(src.bytes.length, SHOW);

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">📖 LZW Dictionary Compression</div>
      <CompressInput defaultText={SAMPLES[0].text} samples={SAMPLES} onChange={setSrc} />

      {!f ? (
        <div className="viz-info sq-msg info">Type some text (or upload a file) above to start.</div>
      ) : (
        <>
          <StepControls st={st} />
          <div className="viz-info sq-msg info" role="status" aria-live="polite">
            {f.msg}
            {src.bytes.length > SHOW && st.atEnd ? ` (The animation covers the first ${SHOW} bytes; the numbers below are for the whole input.)` : ''}
          </div>

          <div className="cmp-bytes" aria-label="input bytes">
            {Array.from(src.bytes.subarray(0, animBytes)).map((b, i) => (
              <span key={i} className={`cmp-byte${i === f.i ? ' hot' : i < f.i ? ' done' : ''}`}>{symLabel(b)}</span>
            ))}
            {src.bytes.length > animBytes && <span className="cmp-dim">… +{(src.bytes.length - animBytes).toLocaleString('en-US')} more</span>}
          </div>

          <div className="cmp-phrase">
            <span>phrase</span><b className="mono">{f.w || '∅'}</b>
            <span>+ next</span><b className="mono">{symLabel(f.c)}</b>
            <span>→</span>
            <b className={`mono ${f.extended ? 'ok' : 'new'}`}>{f.extended ? 'in dictionary ✔' : 'NEW ✚'}</b>
          </div>

          <div className="cmp-grid">
            <div className="cmp-card">
              <div className="cmp-card-t">Dictionary</div>
              <div className="cmp-table-wrap">
                <table className="cmp-table">
                  <tbody>
                    <tr><td className="mono">0–255</td><td colSpan={2}>every single byte (built in, never sent)</td></tr>
                    {res.entries.slice(0, f.dictLen).map(e => (
                      <tr key={e.code} className={e.code === f.added ? 'hot' : ''}><td className="mono">{e.code}</td><td className="mono">{e.str}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="cmp-card">
              <div className="cmp-card-t">Output codes</div>
              <div className="cmp-pairs">
                {res.outputs.slice(0, f.outLen).map((o, i) => (
                  <span key={i} className={`cmp-pair${o.code === f.emitted && i === f.outLen - 1 ? ' hot' : ''}`}><b>{o.code}</b><i>{o.str}</i></span>
                ))}
                {f.outLen === 0 && <span className="cmp-dim">— nothing written yet —</span>}
              </div>
            </div>
          </div>

          <div className="cmp-stats done">
            <div><small>Original</small><b>{fmtBytes(s.n)}</b><em>{fmtBits(s.n * 8)}</em></div>
            <div><small>Codes written</small><b>{s.codes.toLocaleString('en-US')}</b><em>dictionary ended with {s.dictSize.toLocaleString('en-US')} entries</em></div>
            <div><small>Output</small><b>{fmtBytes(Math.ceil(s.bitsOut / 8))}</b><em>{fmtBits(s.bitsOut)} · codes are 9–12 bits wide</em></div>
            <div><small>Ratio</small><b style={{ color: s.ratio < 1 ? 'var(--ag)' : 'var(--ak)' }}>{(s.ratio * 100).toFixed(1)}%</b><em style={{ color: s.ratio < 1 ? 'var(--ag)' : 'var(--ak)' }}>{s.ratio < 1 ? `${((1 - s.ratio) * 100).toFixed(1)}% saved` : 'no saving'}</em></div>
            <div><small>Lossless check</small><b style={{ color: s.verified ? 'var(--ag)' : 'var(--ak)' }}>{s.verified ? '✔ passed' : '✖ FAILED'}</b><em>decoder rebuilt the dictionary and got the original</em></div>
            <div className="cmp-wide"><small>Why it works</small><em>Repeated phrases get one short code each time. The decoder rebuilds the very same dictionary while reading the codes, so the dictionary itself is never stored — for tiny inputs there is not enough repetition yet, so the output can even be bigger.</em></div>
          </div>
        </>
      )}
    </div>
  );
}
