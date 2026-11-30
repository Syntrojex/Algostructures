import { useEffect, useRef, useState } from 'react';
import { fmtBytes } from '../../utils/compression';

/* Shared input box for the compression visualizers: type text OR upload / drop any file.
   The visualizers work on the file's raw BYTES, so a photo, a .zip or a .txt all behave correctly. */

export interface Source { bytes: Uint8Array; name: string; fromFile: boolean }

const MAX_FILE = 5 * 1024 * 1024;
const MAX_TEXT = 20000;

export default function CompressInput({ defaultText, samples, onChange }: {
  defaultText: string;
  samples: { label: string; text: string }[];
  onChange: (s: Source) => void;
}) {
  const [text, setText] = useState(defaultText);
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (file) onChange({ bytes: file.bytes, name: file.name, fromFile: true });
    else onChange({ bytes: new TextEncoder().encode(text), name: 'your text', fromFile: false });
  }, [text, file]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = async (f: File | undefined | null) => {
    if (!f) return;
    if (f.size > MAX_FILE) { setErr(`“${f.name}” is ${fmtBytes(f.size)} — please pick a file under ${fmtBytes(MAX_FILE)} so the browser stays fast.`); return; }
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      setErr('');
      setFile({ name: f.name, bytes: buf });
    } catch { setErr('Could not read that file.'); }
  };

  return (
    <div
      className={`cmp-input${drag ? ' drag' : ''}`}
      onDragOver={e => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files?.[0]); }}
    >
      {file ? (
        <div className="cmp-file">
          <span className="cmp-file-ico">📄</span>
          <div><b>{file.name}</b><br /><small>{fmtBytes(file.bytes.length)} · compressed byte by byte</small></div>
          <button className="viz-btn red" onClick={() => { setFile(null); setErr(''); }}>✕ Remove file</button>
        </div>
      ) : (
        <textarea
          className="cmp-text"
          value={text}
          maxLength={MAX_TEXT}
          rows={3}
          spellCheck={false}
          onChange={e => setText(e.target.value)}
          placeholder="Type or paste any text… or drop a file here"
          aria-label="text to compress"
        />
      )}
      <div className="viz-controls" style={{ marginTop: 8 }}>
        <input ref={pick} type="file" hidden onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="viz-btn cyan" onClick={() => pick.current?.click()}>📁 Upload a file</button>
        {!file && samples.map(s => <button key={s.label} className="viz-btn" onClick={() => setText(s.text)}>{s.label}</button>)}
        {!file && <button className="viz-btn" onClick={() => setText('')}>🧹 Clear</button>}
        {!file && <span className="cmp-count">{text.length.toLocaleString('en-US')} chars</span>}
      </div>
      {err && <div className="viz-info sq-msg error">⚠ {err}</div>}
    </div>
  );
}
