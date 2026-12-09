// Shareable state for /compare/ and the localStorage watchlist ("My ETFs").
// Pure functions only, so node:test can load this file directly. Nothing here looks up fund data:
// labels and expense ratios are exactly what the visitor typed.

export type Fund = { label: string; er: number }; // er in percent, e.g. 0.03 means 0.03%
export type CompareState = { funds: Fund[]; amount: number; years: number; r: number; contribution: number };
export type SavedFund = Fund & { saved: string };

export const DEFAULT_STATE: CompareState = {
  funds: [{ label: 'Fund A', er: 0.1 }, { label: 'Fund B', er: 0.5 }],
  amount: 10000, years: 10, r: 5, contribution: 0,
};
export const WATCHLIST_KEY = 'etfnd.myetfs.v1';
export const MAX_FUNDS = 3;
export const MAX_SAVED = 20;

export const cleanLabel = (s: unknown) => String(s ?? '').replace(/[^A-Za-z0-9 .&'()\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const num = (v: unknown, min: number, max: number) => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
export const cleanEr = (v: unknown) => num(v, 0, 20);

/** f=IVV~0.03,ABC~0.2&amt=10000&y=10&r=5&c=0 → state. Invalid parts fall back to defaults; never throws. */
export function parseCompareQuery(search: string): CompareState {
  const p = new URLSearchParams(search);
  const funds: Fund[] = [];
  for (const part of (p.get('f') || '').split(',')) {
    const [rawLabel, rawEr] = part.split('~');
    const label = cleanLabel(rawLabel);
    const er = cleanEr(rawEr);
    if (label && er !== null && funds.length < MAX_FUNDS) funds.push({ label, er });
  }
  return {
    funds: funds.length >= 2 ? funds : DEFAULT_STATE.funds,
    amount: num(p.get('amt'), 1, 1e9) ?? DEFAULT_STATE.amount,
    years: Math.floor(num(p.get('y'), 0, 100) ?? DEFAULT_STATE.years),
    r: num(p.get('r'), -99, 100) ?? DEFAULT_STATE.r,
    contribution: num(p.get('c'), 0, 1e9) ?? DEFAULT_STATE.contribution,
  };
}

export function buildCompareQuery(s: CompareState): string {
  const f = s.funds.slice(0, MAX_FUNDS).map((x) => cleanLabel(x.label) + '~' + x.er).join(',');
  const p = new URLSearchParams({ f, amt: String(s.amount), y: String(s.years), r: String(s.r) });
  if (s.contribution) p.set('c', String(s.contribution));
  return '?' + p.toString().replaceAll('%7E', '~').replaceAll('%2C', ',');
}

/** Parse whatever is in localStorage; drop anything malformed. */
export function parseWatchlist(raw: string | null): SavedFund[] {
  try {
    const arr = JSON.parse(raw || '[]');
    if (!Array.isArray(arr)) return [];
    const out: SavedFund[] = [];
    for (const x of arr) {
      const label = cleanLabel(x?.label);
      const er = cleanEr(x?.er);
      const saved = /^\d{4}-\d{2}-\d{2}$/.test(String(x?.saved)) ? String(x.saved) : '';
      if (label && er !== null && !out.some((o) => o.label.toLowerCase() === label.toLowerCase())) out.push({ label, er, saved });
    }
    return out.slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

/** Add or update by label (case-insensitive); newest first. */
export function upsertSaved(list: SavedFund[], f: Fund, today: string): SavedFund[] {
  const label = cleanLabel(f.label);
  const er = cleanEr(f.er);
  if (!label || er === null) return list;
  return [{ label, er, saved: today }, ...list.filter((x) => x.label.toLowerCase() !== label.toLowerCase())].slice(0, MAX_SAVED);
}
