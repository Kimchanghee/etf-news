// ETF comparison, shareable query, watchlist parsing and the filings "this week" view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compareFunds, feeDrag } from '../src/lib/calc.ts';
import { parseCompareQuery, buildCompareQuery, parseWatchlist, upsertSaved, DEFAULT_STATE } from '../src/lib/compare-query.ts';
import { recentFilings, registrantName } from '../src/lib/filings-week.ts';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('compareFunds: two years by hand and gap to lowest-cost fund', () => {
  const [a, b] = compareFunds({ initial: 1000, contribution: 0, years: 2, r: 0.1 }, [{ label: 'A', er: 0.01 }, { label: 'B', er: 0 }]);
  near(a.net, 1000 * 1.1 * 0.99 * 1.1 * 0.99);
  near(b.net, 1210);
  near(b.gapToLowest, 0);
  near(a.gapToLowest, 1210 - a.net);
  near(a.feesPaid, 11 + 1089 * 1.1 * 0.01);
  assert.equal(a.yearly.length, 2);
});

test('compareFunds matches feeDrag for three funds with contributions', () => {
  const base = { initial: 5000, contribution: 500, years: 15, r: 0.06 };
  const out = compareFunds(base, [{ label: 'X', er: 0.0003 }, { label: 'Y', er: 0.002 }, { label: 'Z', er: 0.0075 }]);
  out.forEach((o, i) => near(o.net, feeDrag({ ...base, er: [0.0003, 0.002, 0.0075][i] }).net));
  assert.ok(out[0].gapToLowest === 0 && out[2].gapToLowest > out[1].gapToLowest);
});

test('compare query round-trips and rejects junk', () => {
  const s = { funds: [{ label: 'IVV', er: 0.03 }, { label: 'My fund', er: 0.4 }, { label: 'C', er: 1 }], amount: 25000, years: 20, r: 6, contribution: 100 };
  const q = buildCompareQuery(s);
  assert.equal(q, '?f=IVV~0.03,My+fund~0.4,C~1&amt=25000&y=20&r=6&c=100');
  assert.deepEqual(parseCompareQuery(q), s);
  assert.deepEqual(parseCompareQuery('?f=<script>~0.1,B~99&amt=-5&y=abc'), DEFAULT_STATE);
  assert.equal(parseCompareQuery('?f=A~0.1,B~0.2,C~0.3,D~0.4').funds.length, 3);
});

test('watchlist parsing drops malformed and duplicate entries', () => {
  const list = parseWatchlist(JSON.stringify([{ label: 'ivv', er: 0.03, saved: '2026-12-09' }, { label: 'IVV', er: 0.5 }, { label: '', er: 1 }, { label: 'Bad', er: 'x' }, 7]));
  assert.deepEqual(list, [{ label: 'ivv', er: 0.03, saved: '2026-12-09' }]);
  assert.deepEqual(parseWatchlist('not json'), []);
  const up = upsertSaved(list, { label: 'IVV', er: 0.04 }, '2026-12-10');
  assert.deepEqual(up, [{ label: 'IVV', er: 0.04, saved: '2026-12-10' }]);
});

test('this-week filings come only from the committed snapshot window', () => {
  const data = JSON.parse(fs.readFileSync('src/data/filings.json', 'utf8'));
  const w = recentFilings(data, 7);
  assert.equal(w.end, data.windowEnd);
  for (const r of w.rows) assert.ok(r.date >= w.start && r.date <= data.windowEnd && data.rows.some((x: { url: string }) => x.url === r.url));
  assert.equal(Object.values(w.byForm).reduce((a, b) => a + b, 0), w.rows.length);
  const fake = recentFilings({ windowEnd: '2026-12-08', rows: [
    { filer: 'A Trust  (CIK 0000000001)', date: '2026-12-02', form: '485APOS', name: 'x', url: 'u1' },
    { filer: 'B Trust  (CIK 0000000002)', date: '2026-12-01', form: '485BPOS', name: 'x', url: 'u2' },
    { filer: 'A Trust  (CIK 0000000001)', date: '2026-12-08', form: '485BPOS', name: 'x', url: 'u3' },
  ] }, 7);
  assert.equal(fake.start, '2026-12-02');
  assert.deepEqual(fake.rows.map((r) => r.url), ['u3', 'u1']);
  assert.deepEqual(fake.registrants, ['A Trust']);
  assert.equal(registrantName('Tidal Trust II  (CIK 0001924868)'), 'Tidal Trust II');
});
