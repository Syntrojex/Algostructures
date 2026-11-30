import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import { searchTopics, highlightMatch } from '../data/searchIndex';
import { GROUPS, KIND_TITLES, PAGES, pagesOf, PLAYGROUND_HREF, type GroupKind } from '../data/registry';
import GroupArt from '../components/GroupArt';
import { topVisited } from '../utils/visits';

const HINT_CYCLES = [
  'Try "bubble sort"', 'Try "dijkstra"', 'Try "hanoi"', 'Try "linked list"',
  'Try "huffman"', 'Try "bst"', 'Try "knapsack"', 'Try "heap"', 'Try "binary search"',
];

/** small tag shown on a topic card */
const GROUP_TAG: Record<string, { text: string; cls: string }> = {
  hashing: { text: 'PLAYGROUND', cls: 'play' },
  trees: { text: 'PLAYGROUND', cls: 'play' },
  graphs: { text: 'PLAYGROUND', cls: 'play' },
  queue: { text: 'PLAYGROUND', cls: 'play' },
  compression: { text: 'NEW', cls: 'new' },
};

type Filter = 'all' | GroupKind;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'ds', label: 'Data Structures' },
  { key: 'algo', label: 'Algorithms' },
  { key: 'play', label: 'Games' },
  { key: 'tool', label: 'Tools' },
];

export default function HomePage() {
  const { navigateTo, homeClickVersion } = useApp();
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<ReturnType<typeof searchTopics>>([]);
  const [showDrop, setShowDrop] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [hint, setHint]         = useState('');
  const [filter, setFilter]     = useState<Filter>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const dropRef  = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let idx = 0;
    const next = () => { setHint(HINT_CYCLES[idx % HINT_CYCLES.length]); idx++; };
    next();
    const t = setInterval(next, 2800);
    return () => clearInterval(t);
  }, []);

  const handleInput = useCallback((v: string) => {
    setQuery(v);
    const res = searchTopics(v);
    setResults(res);
    setShowDrop(v.length > 0 && res.length > 0);
    setActiveIdx(-1);
  }, []);

  const handleSelect = useCallback((group: string, sub: string) => {
    navigateTo(group, sub);
    setQuery('');
    setShowDrop(false);
  }, [navigateTo]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDrop) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, -1)); }
    else if (e.key === 'Enter' && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault(); handleSelect(results[activeIdx].group, results[activeIdx].sub);
    }
    else if (e.key === 'Escape') setShowDrop(false);
  };

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node) && inputRef.current !== e.target)
        setShowDrop(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // "/" jumps to the search box, like on most documentation sites
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === '/' && !(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // the pages THIS visitor opened most (kept in the browser) — empty for a first-time visitor, then the row stays hidden
  const popular = useMemo(() => {
    const keys = topVisited(new Set(PAGES.map(p => p.key)), 4);
    return keys.map(k => PAGES.find(p => p.key === k)).filter((p): p is NonNullable<typeof p> => !!p);
  }, [homeClickVersion]); // eslint-disable-line react-hooks/exhaustive-deps — re-read every time the visitor comes back Home
  const kinds = (['ds', 'algo', 'play', 'tool'] as GroupKind[]).filter(k => filter === 'all' || filter === k);

  return (
    <div className="hp2">
      <div className="hp2-orb" aria-hidden="true" />

      {/* ───────── hero ───────── */}
      <header className="hp2-hero">
        <button className="hp2-pill" onClick={() => navigateTo('compression', 'huffman-coding')}>
          <span className="hp2-dot" /> New: upload a file and watch it compress <span className="hp2-arrow">→</span>
        </button>
        <h1 className="hp2-title">
          Watch algorithms<br /><span className="hp2-grad">think.</span>
        </h1>
        <p className="hp2-sub">
          {PAGES.length} interactive visualizers with real C++ running line by line.
          Step forward and back, use your own input, build your own trees and graphs.
        </p>

        <div className="hp2-search">
          <span className="hp2-search-ico">🔍</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search algorithms and data structures…"
            value={query}
            onChange={e => handleInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => query && results.length > 0 && setShowDrop(true)}
            autoComplete="off"
            aria-label="Search topics"
          />
          <span className="hp2-kbd">/</span>
          <div ref={dropRef} className={`hero-search-dropdown ${showDrop ? 'show' : ''}`}>
            {results.length > 0 && (
              <>
                <div className="search-dropdown-header">{results.length} results</div>
                {results.map((r, i) => (
                  <div
                    key={r.sub}
                    className={`search-item ${i === activeIdx ? 'active' : ''}`}
                    onMouseDown={() => handleSelect(r.group, r.sub)}
                    onMouseEnter={() => setActiveIdx(i)}
                  >
                    <span className="search-item-icon">{r.icon}</span>
                    <span className="search-item-name" dangerouslySetInnerHTML={{ __html: highlightMatch(r.name, query) }} />
                    <span className="search-item-tag">{r.parent}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
        <div className="hp2-hint"><span>{hint}</span></div>
      </header>

      {/* ───────── filter tabs ───────── */}
      <nav className="hp2-tabs" aria-label="Filter topics">
        {FILTERS.map(f => (
          <button key={f.key} className={filter === f.key ? 'on' : ''} onClick={() => setFilter(f.key)}>{f.label}</button>
        ))}
      </nav>

      {/* ───────── popular ───────── */}
      {filter === 'all' && popular.length > 0 && (
        <section className="hp2-pop">
          <h3>YOUR MOST VISITED</h3>
          <div className="hp2-pop-row">
            {popular.map(p => {
              const g = GROUPS.find(x => x.key === p.group);
              return (
                <button key={p.key} className="hp2-pop-card" onClick={() => navigateTo(p.group, p.key)}>
                  <span className="hp2-pop-ico">{g?.icon}</span>
                  <span><b>{p.title.replace(/ Visualizer$/, '')}</b><small>{g?.name}</small></span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ───────── topics ───────── */}
      {kinds.map(kind => (
        <section key={kind} className="hp2-section">
          <div className="hp2-section-head">
            <h2>{KIND_TITLES[kind].title}</h2>
            <span>{KIND_TITLES[kind].sub}</span>
          </div>
          <div className="hp2-grid">
            {GROUPS.filter(g => g.kind === kind).map((g, i) => {
              const pages = pagesOf(g.key);
              const tag = GROUP_TAG[g.key];
              const shown = [...pages].sort((a, b) => Number(/playground|upload/i.test(b.title + (b.badge ?? ''))) - Number(/playground|upload/i.test(a.title + (a.badge ?? '')))).slice(0, 3);
              return (
                <article key={g.key} className={`hp2-card${tag?.cls === 'new' ? ' is-new' : ''}`} style={{ animationDelay: `${i * 0.04}s` }}>
                  <div className="hp2-card-art" onClick={() => navigateTo(g.key, pages[0].key)}>
                    <GroupArt group={g.key} />
                  </div>
                  <div className="hp2-card-body">
                    <div className="hp2-card-title" onClick={() => navigateTo(g.key, pages[0].key)}>
                      <span>{g.icon} {g.name}</span>
                      {tag ? <em className={`hp2-tag ${tag.cls}`}>{tag.text}</em> : <em className="hp2-count">{pages.length}</em>}
                    </div>
                    <p>{g.blurb}</p>
                    <div className="hp2-chips">
                      {shown.map(p => (
                        <button key={p.key} className={`hp2-chip${p.badge === 'Class Lab' ? ' lab' : ''}`} onClick={() => navigateTo(g.key, p.key)} title={p.title}>
                          {p.title.replace(/ Visualizer$/, '')}
                        </button>
                      ))}
                      {pages.length > shown.length && <span className="hp2-more">+{pages.length - shown.length}</span>}
                    </div>
                  </div>
                </article>
              );
            })}

            {kind === 'tool' && (
              <a className="hp2-card hp2-card-play" href={PLAYGROUND_HREF}>
                <div className="hp2-card-art hp2-card-art-text">⌨️</div>
                <div className="hp2-card-body">
                  <div className="hp2-card-title"><span>Code Playground</span><em className="hp2-tag soon">EARLY PREVIEW</em></div>
                  <p>Paste your own C++ code. Running and visualizing it is coming soon.</p>
                </div>
              </a>
            )}
          </div>
        </section>
      ))}

      <div className="hp2-count-line">{PAGES.length} visualizers · C++ · free</div>
    </div>
  );
}
