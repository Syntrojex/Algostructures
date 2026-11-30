import { useMemo, useState } from 'react';
import CompressInput, { type Source } from './CompressInput';
import { StepControls, useStepper } from './useStepper';
import { fmtBits, fmtBytes, huffmanFrames, huffmanStats, layoutForest, leafCount, symLabel, type HNode, type HuffFrame } from '../../utils/compression';

/* HUFFMAN CODING — type text or upload any file and watch: count → priority queue → merge → codes → encode. */

const SAMPLES = [
  { label: '📝 Sentence', text: 'this is an example of a huffman tree and it shows how common letters get short codes' },
  { label: '🔤 ABRACADABRA', text: 'ABRACADABRA' },
  { label: '📚 Paragraph', text: 'Huffman coding gives frequent symbols short bit patterns and rare symbols long ones. The more lopsided the letter counts are, the more space it saves, because the average code gets shorter than the usual eight bits per character. Text in English is a good example: the letter e and the space appear all the time while q and z are rare.' },
  { label: '🟦 aaaaaaab', text: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaab' },
];

const GX = 44, GY = 64, R = 17, PAD = 28, MAX_DRAW_LEAVES = 40;

export default function HuffmanVisualizer() {
  const [src, setSrc] = useState<Source>({ bytes: new Uint8Array(0), name: '', fromFile: false });
  const frames = useMemo(() => huffmanFrames(src.bytes), [src]);
  const stats = useMemo(() => huffmanStats(src.bytes), [src]);
  const st = useStepper(frames.length, frames);
  const f: HuffFrame | undefined = frames[st.idx];

  const draw = stats.distinct <= MAX_DRAW_LEAVES;

  /* the path the current byte takes in the tree during the encode phase */
  const pathIds = useMemo(() => {
    const out = new Set<number>();
    if (!f || f.phase !== 'encode' || f.scan < 0 || !f.codes || !f.forest[0]) return out;
    let cur: HNode | null = f.forest[0];
    out.add(cur.id);
    const code = f.codes[src.bytes[f.scan]] ?? '';
    for (const bit of code) { if (!cur) break; cur = bit === '0' ? cur.l : cur.r; if (cur) out.add(cur.id); }
    return out;
  }, [f, src]);

  return (
    <div className="viz-panel">
      <div className="viz-panel-title">🗜️ Huffman Coding</div>
      <CompressInput defaultText={SAMPLES[0].text} samples={SAMPLES} onChange={setSrc} />

      {frames.length === 0 || !f ? (
        <div className="viz-info sq-msg info">Type some text (or upload a file) above to start.</div>
      ) : (
        <>
          <StepControls st={st} />
          <div className="cmp-phases">
            {['1 · Count', '2 · Priority queue', '3 · Merge', '4 · Codes', '5 · Encode', '✔ Result'].map(p => (
              <span key={p} className={f.title.startsWith(p.slice(0, 1)) ? 'on' : ''}>{p}</span>
            ))}
          </div>
          <div className="viz-info sq-msg info" role="status" aria-live="polite"><b>{f.title}:</b> {f.msg}</div>

          {/* input bytes strip */}
          <ByteStrip data={src.bytes} scan={f.scan} upTo={f.phase === 'encode' || f.phase === 'done' ? f.streamSyms : f.phase === 'count' ? f.scan + 1 : 0} />

          <div className="viz-stage cmp-stage">
            {f.phase === 'count' ? (
              <div className="cmp-chips">
                {f.counts.map(([s, c]) => (
                  <div key={s} className={`cmp-chip${src.bytes[f.scan] === s ? ' hot' : ''}`}><b>{symLabel(s)}</b><span>{c}</span></div>
                ))}
              </div>
            ) : draw ? (
              <ForestSvg frame={f} pathIds={pathIds} showBits={f.phase === 'codes' || f.phase === 'encode' || f.phase === 'done'} />
            ) : (
              <div className="cmp-chips">
                <div className="viz-info" style={{ width: '100%' }}>{stats.distinct} different symbols is too many to draw as a tree. The queue still merges the two smallest each step — {f.forest.length} {f.forest.length === 1 ? 'tree is' : 'trees are'} left.</div>
                {f.forest.slice(0, 60).map(n => (
                  <div key={n.id} className={`cmp-chip${f.hi.includes(n.id) ? ' hot' : ''}`}><b>{n.sym !== null ? symLabel(n.sym) : `${leafCount(n)}×`}</b><span>{n.w}</span></div>
                ))}
              </div>
            )}
          </div>

          <div className="cmp-grid">
            <div className="cmp-card">
              <div className="cmp-card-t">Code table</div>
              <div className="cmp-table-wrap">
                <table className="cmp-table">
                  <thead><tr><th>byte</th><th>count</th><th>code</th><th>bits</th></tr></thead>
                  <tbody>
                    {stats.codes.slice(0, 48).map(e => {
                      const shown = f.codes?.[e.sym];
                      return (
                        <tr key={e.sym} className={f.phase === 'encode' && src.bytes[f.scan] === e.sym ? 'hot' : ''}>
                          <td>{symLabel(e.sym)}</td><td>{e.freq}</td>
                          <td className="mono">{shown ?? '·'}</td><td>{shown ? shown.length : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {stats.codes.length > 48 && <div className="cmp-more">…and {stats.codes.length - 48} more symbols</div>}
              </div>
            </div>
            <div className="cmp-card">
              <div className="cmp-card-t">Compressed bit stream {f.streamSyms ? `(first ${Math.min(f.stream.length, 640)} bits)` : ''}</div>
              <div className="cmp-bits">{f.stream || <span className="cmp-dim">— nothing written yet —</span>}</div>
            </div>
          </div>

          <Summary done={f.phase === 'done'} src={src} stats={stats} />
        </>
      )}
    </div>
  );
}

function Summary({ done, src, stats }: { done: boolean; src: Source; stats: ReturnType<typeof huffmanStats> }) {
  if (!stats.n) return null;
  const ratioCol = stats.ratio < 1 ? 'var(--ag)' : 'var(--ak)';
  return (
    <div className={`cmp-stats${done ? ' done' : ''}`}>
      <div><small>Original</small><b>{fmtBytes(stats.n)}</b><em>{fmtBits(stats.origBits)}</em></div>
      <div><small>Encoded data</small><b>{fmtBits(stats.payloadBits)}</b><em>{(stats.payloadBits / stats.origBits * 100).toFixed(1)}% of original</em></div>
      <div><small>+ code table</small><b>{fmtBits(stats.tableBits)}</b><em>{stats.distinct} symbols × 16 bits + header</em></div>
      <div><small>Total</small><b style={{ color: ratioCol }}>{fmtBytes(Math.ceil(stats.totalBits / 8))}</b><em style={{ color: ratioCol }}>{(stats.ratio * 100).toFixed(1)}% · {stats.ratio < 1 ? `${((1 - stats.ratio) * 100).toFixed(1)}% saved` : 'no saving'}</em></div>
      <div><small>Average code</small><b>{stats.avgLen.toFixed(2)} bits</b><em>entropy limit {stats.entropy.toFixed(2)}</em></div>
      <div><small>Lossless check</small><b style={{ color: stats.verified ? 'var(--ag)' : 'var(--ak)' }}>{stats.verified ? '✔ passed' : '✖ FAILED'}</b><em>decoded {fmtBytes(stats.verifiedBytes)}{stats.verifiedBytes < stats.n ? ' (prefix)' : ''} back to the original</em></div>
      {src.fromFile && <div className="cmp-wide"><small>Note</small><em>The bytes of “{src.name}” were compressed, so already-compressed files (zip, jpg, mp3, png…) hardly shrink — their bytes are almost evenly distributed.</em></div>}
    </div>
  );
}

function ByteStrip({ data, scan, upTo }: { data: Uint8Array; scan: number; upTo: number }) {
  const SHOW = 64;
  const start = scan >= SHOW ? Math.max(0, scan - SHOW + 12) : 0;
  const end = Math.min(data.length, start + SHOW);
  const cells: JSX.Element[] = [];
  for (let i = start; i < end; i++) {
    cells.push(<span key={i} className={`cmp-byte${i === scan ? ' hot' : i < upTo ? ' done' : ''}`}>{symLabel(data[i])}</span>);
  }
  return (
    <div className="cmp-bytes" aria-label="input bytes">
      {start > 0 && <span className="cmp-dim">…</span>}{cells}{end < data.length && <span className="cmp-dim">… +{(data.length - end).toLocaleString('en-US')} more</span>}
    </div>
  );
}

function ForestSvg({ frame, pathIds, showBits }: { frame: HuffFrame; pathIds: Set<number>; showBits: boolean }) {
  const lay = useMemo(() => layoutForest(frame.forest), [frame.forest]);
  const W = Math.max(lay.cols - 1, 0) * GX + PAD * 2 + 2 * R;
  const H = lay.depth * GY + PAD * 2 + R + 28;
  const px = (x: number) => PAD + R + x * GX;
  const py = (y: number) => PAD + y * GY;
  return (
    <div className="cmp-svgwrap">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="cmp-svg">
        {lay.edges.map((e, i) => {
          const on = pathIds.has(e.from.node.id) && pathIds.has(e.to.node.id);
          const hot = frame.hi.includes(e.to.node.id) && frame.phase === 'codes';
          return (
            <g key={i}>
              <line x1={px(e.from.x)} y1={py(e.from.y)} x2={px(e.to.x)} y2={py(e.to.y)} className={`cmp-edge${on ? ' on' : ''}${hot ? ' hot' : ''}`} />
              {showBits && <text x={(px(e.from.x) + px(e.to.x)) / 2 + (e.bit === '0' ? -8 : 8)} y={(py(e.from.y) + py(e.to.y)) / 2 - 2} className={`cmp-bit b${e.bit}`} textAnchor="middle">{e.bit}</text>}
            </g>
          );
        })}
        {lay.nodes.map(n => {
          const leaf = n.node.sym !== null;
          const hot = frame.hi.includes(n.node.id);
          const code = leaf && frame.codes ? frame.codes[n.node.sym as number] : undefined;
          return (
            <g key={n.node.id} className={`cmp-node${leaf ? ' leaf' : ''}${hot ? ' hot' : ''}${pathIds.has(n.node.id) ? ' path' : ''}`}>
              <circle cx={px(n.x)} cy={py(n.y)} r={R} />
              <text x={px(n.x)} y={py(n.y) + 5} textAnchor="middle" className="cmp-nt">{leaf ? symLabel(n.node.sym as number) : n.node.w}</text>
              {leaf && <text x={px(n.x)} y={py(n.y) + R + 13} textAnchor="middle" className="cmp-nw">{n.node.w}</text>}
              {leaf && code && <text x={px(n.x)} y={py(n.y) + R + 25} textAnchor="middle" className="cmp-nc">{code}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
