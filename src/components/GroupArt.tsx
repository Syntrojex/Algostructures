/* Small decorative illustrations for the Home page cards — one per topic group.
   Pure SVG, no state; the colours come from the site's CSS variables so they follow the theme. */

const C = 'var(--ac)', P = 'var(--ap)', O = 'var(--ao)', G = 'var(--ag)', BG = 'var(--bgc)', TX = 'var(--tp)';
const W = 240, H = 100;

function Bars({ vals, cur = [], hi = [], done = 0 }: { vals: number[]; cur?: number[]; hi?: number[]; done?: number }) {
  const n = vals.length, bw = (W - 24) / n - 5;
  return (
    <>
      {vals.map((v, i) => {
        const col = hi.includes(i) ? O : cur.includes(i) ? P : i >= n - done ? G : C;
        const h = (v / 100) * (H - 14);
        return <rect key={i} x={12 + i * (bw + 5)} y={H - 6 - h} width={bw} height={h} rx={3} fill={col} fillOpacity={0.28} stroke={col} strokeOpacity={0.9} />;
      })}
    </>
  );
}

function Tree({ hi, nums }: { hi?: number; nums?: boolean }) {
  const pts: [number, number][] = [[120, 14], [70, 46], [170, 46], [45, 82], [95, 82], [145, 82], [195, 82]];
  const ed = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
  const lab = [40, 20, 60, 10, 30, 50, 70];
  return (
    <>
      {ed.map(([a, b], i) => <line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={C} strokeOpacity={0.5} strokeWidth={1.6} />)}
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={11} fill={BG} stroke={hi === i ? O : C} strokeWidth={2} />
          {nums !== false && <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9} fontFamily="monospace" fill={TX}>{lab[i]}</text>}
        </g>
      ))}
    </>
  );
}

function Graph() {
  const Pn: [number, number][] = [[28, 50], [85, 20], [85, 80], [150, 24], [150, 76], [205, 50]];
  const E = [[0, 1], [0, 2], [1, 3], [2, 4], [1, 2], [3, 5], [4, 5], [3, 4]];
  const path = [[0, 1], [1, 3], [3, 5]];
  const on = (a: number, b: number) => path.some(([x, y]) => x === a && y === b);
  return (
    <>
      {E.map(([a, b], i) => <line key={i} x1={Pn[a][0]} y1={Pn[a][1]} x2={Pn[b][0]} y2={Pn[b][1]} stroke={on(a, b) ? G : C} strokeOpacity={on(a, b) ? 1 : 0.35} strokeWidth={on(a, b) ? 3 : 1.4} />)}
      {Pn.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={11} fill={BG} stroke={[0, 1, 3, 5].includes(i) ? G : C} strokeWidth={2} />
          <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9} fontFamily="monospace" fill={TX}>{'ABCDEF'[i]}</text>
        </g>
      ))}
    </>
  );
}

function Boxes({ items, x0 = 14, y = 34, hi = -1, arrows = true }: { items: (string | number)[]; x0?: number; y?: number; hi?: number; arrows?: boolean }) {
  const w = 38, gap = 18;
  return (
    <>
      {items.map((v, i) => {
        const x = x0 + i * (w + gap);
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={28} rx={6} fill={BG} stroke={hi === i ? O : C} strokeOpacity={0.8} />
            <text x={x + w / 2} y={y + 18} textAnchor="middle" fontSize={11} fontFamily="monospace" fill={TX}>{v}</text>
            {arrows && i < items.length - 1 && (
              <>
                <line x1={x + w} y1={y + 14} x2={x + w + gap - 3} y2={y + 14} stroke={P} strokeWidth={2} />
                <path d={`M${x + w + gap - 7} ${y + 10} L${x + w + gap - 2} ${y + 14} L${x + w + gap - 7} ${y + 18}`} fill="none" stroke={P} strokeWidth={2} />
              </>
            )}
          </g>
        );
      })}
    </>
  );
}

function Stack({ vals }: { vals: number[] }) {
  return <>{vals.map((v, i) => (
    <g key={i}>
      <rect x={80} y={6 + i * 22} width={80} height={18} rx={5} fill={BG} stroke={i === 0 ? O : C} strokeOpacity={0.8} />
      <text x={120} y={19 + i * 22} textAnchor="middle" fontSize={10} fontFamily="monospace" fill={TX}>{v}</text>
    </g>
  ))}</>;
}

function Hash() {
  const rows: [string, string[]][] = [['0', []], ['1', ['15', '22']], ['2', []], ['3', ['10', '17']], ['4', ['8']]];
  return <>{rows.map(([k, items], i) => {
    const y = 4 + i * 19;
    return (
      <g key={i}>
        <rect x={60} y={y} width={18} height={15} rx={4} fill={BG} stroke={C} strokeOpacity={0.6} />
        <text x={69} y={y + 11} textAnchor="middle" fontSize={9} fill={C} fontFamily="monospace">{k}</text>
        {items.map((it, j) => (
          <g key={j}>
            <line x1={78 + j * 40} y1={y + 7.5} x2={88 + j * 40} y2={y + 7.5} stroke={C} strokeOpacity={0.5} />
            <rect x={88 + j * 40} y={y} width={30} height={15} rx={4} fill={BG} stroke={it === '17' ? O : P} />
            <text x={103 + j * 40} y={y + 11} textAnchor="middle" fontSize={9} fill={TX} fontFamily="monospace">{it}</text>
          </g>
        ))}
      </g>
    );
  })}</>;
}

function Huff() {
  const L: [number, number, number, number][] = [[120, 14, 70, 48], [120, 14, 170, 48], [70, 48, 40, 82], [70, 48, 100, 82], [170, 48, 145, 82], [170, 48, 200, 82]];
  const N: [number, number, string, boolean][] = [[120, 14, '11', false], [70, 48, '6', false], [170, 48, '5', true], [40, 82, 'C', true], [100, 82, 'D', true], [145, 82, 'B', true], [200, 82, 'A', true]];
  return (
    <>
      {L.map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} stroke={P} strokeOpacity={0.6} strokeWidth={1.6} />)}
      <text x={86} y={28} fontSize={8} fill={C} fontFamily="monospace">0</text>
      <text x={148} y={28} fontSize={8} fill={P} fontFamily="monospace">1</text>
      {N.map(([x, y, l, leaf], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={11} fill={BG} stroke={leaf ? P : C} strokeWidth={2} />
          <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9} fontFamily="monospace" fill={TX}>{l}</text>
        </g>
      ))}
    </>
  );
}

function DP() {
  return <>{[0, 1, 2, 3].flatMap(r => [0, 1, 2, 3, 4, 5].map(c => {
    const hit = (r === 1 && c === 2) || (r === 2 && c === 3) || (r === 3 && c === 4);
    return (
      <g key={`${r}-${c}`}>
        <rect x={14 + c * 36} y={6 + r * 23} width={32} height={20} rx={4} fill={hit ? G : BG} fillOpacity={hit ? 0.3 : 1} stroke={C} strokeOpacity={0.3} />
        <text x={30 + c * 36} y={20 + r * 23} textAnchor="middle" fontSize={9} fill="var(--ts)" fontFamily="monospace">{(r * c) % 9}</text>
      </g>
    );
  }))}</>;
}

function Bits() {
  return <>{'10110100'.split('').map((b, i) => (
    <g key={i}>
      <rect x={14 + i * 28} y={32} width={24} height={30} rx={5} fill={BG} stroke={b === '1' ? G : C} strokeOpacity={b === '1' ? 1 : 0.4} />
      <text x={26 + i * 28} y={52} textAnchor="middle" fontSize={13} fontFamily="monospace" fill={b === '1' ? G : 'var(--tm)'}>{b}</text>
    </g>
  ))}</>;
}

function Hanoi() {
  const disks: [number, number, number][] = [[120, 70, 70], [120, 52, 52], [120, 34, 36]];
  return (
    <>
      {[40, 120, 200].map(x => <rect key={x} x={x - 2} y={20} width={4} height={64} rx={2} fill="var(--tm)" fillOpacity={0.5} />)}
      <rect x={14} y={84} width={212} height={4} rx={2} fill="var(--tm)" fillOpacity={0.4} />
      {disks.map(([x, y, w], i) => <rect key={i} x={x - w / 2} y={y + 12 - i * 0} width={w} height={14} rx={5} fill={[C, P, O][i]} fillOpacity={0.35} stroke={[C, P, O][i]} />)}
    </>
  );
}

function Chart() {
  return (
    <>
      <path d="M14 88 L226 88 M14 88 L14 8" stroke="var(--tm)" strokeOpacity={0.5} />
      <path d="M14 84 L226 82" stroke={G} strokeWidth={2} fill="none" />
      <path d="M14 84 Q120 82 226 40" stroke={C} strokeWidth={2} fill="none" />
      <path d="M14 84 Q100 80 190 10" stroke={O} strokeWidth={2} fill="none" />
    </>
  );
}

function Recursion() {
  const pts: [number, number][] = [[120, 12], [75, 40], [165, 40], [52, 70], [98, 70], [142, 70], [188, 70]];
  return (
    <>
      {[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].map(([a, b], i) => <line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={C} strokeOpacity={0.5} />)}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8} fill={BG} stroke={i > 2 ? G : i === 0 ? O : C} strokeWidth={2} />)}
    </>
  );
}

export default function GroupArt({ group }: { group: string }) {
  let art: JSX.Element;
  switch (group) {
    case 'arrays': art = <Bars vals={[30, 50, 70, 40, 62, 80]} hi={[3]} />; break;
    case 'linked-list': art = <Boxes items={[12, 7, 31, 5]} x0={10} hi={1} />; break;
    case 'stack': art = <Stack vals={[42, 17, 8, 23]} />; break;
    case 'queue': art = <Boxes items={['A', 'B', 'C', 'D']} x0={10} arrows={false} hi={0} />; break;
    case 'hashing': art = <Hash />; break;
    case 'trees': art = <Tree hi={2} />; break;
    case 'heap': art = <Bars vals={[95, 80, 70, 50, 60, 30, 40, 20]} cur={[0]} />; break;
    case 'sorting': art = <Bars vals={[30, 60, 45, 80, 20, 95, 50]} cur={[2]} done={1} />; break;
    case 'searching': art = <Bars vals={[10, 20, 30, 40, 50, 60, 70, 80]} hi={[3]} />; break;
    case 'graphs': art = <Graph />; break;
    case 'dp': art = <DP />; break;
    case 'compression': art = <Huff />; break;
    case 'recursion': art = <Recursion />; break;
    case 'bit': art = <Bits />; break;
    case 'puzzles': art = <Hanoi />; break;
    default: art = <Chart />;
  }
  return <svg viewBox={`0 0 ${W} ${H}`} className="hp2-art" aria-hidden="true" preserveAspectRatio="xMidYMid meet">{art}</svg>;
}
