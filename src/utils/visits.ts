/* Remembers, in THIS browser only, how often the visitor opened each page — used by the Home page's
   "Your most visited" row. Nothing leaves the device (there is no server), and it is silently
   skipped when storage is blocked (private window etc.). */

const KEY = 'algostructures_visits';

function read(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}

export function recordVisit(pageKey: string): void {
  try {
    const all = read();
    all[pageKey] = (all[pageKey] || 0) + 1;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage unavailable — fine */ }
}

/** page keys, most opened first (only keys that still exist in `valid`) */
export function topVisited(valid: Set<string>, n: number): string[] {
  return Object.entries(read())
    .filter(([k, c]) => valid.has(k) && c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);
}
