// Refreshes the SEC EDGAR full-text search snapshot for ETF registration filings.
// The window rolls with the run date (last 14 days) instead of pointing at a fixed historical range.
// On any failure the previous snapshot is kept untouched and the script exits non-zero.
import fs from 'node:fs/promises';

const p = 'src/data/filings.json';
const old = JSON.parse(await fs.readFile(p, 'utf8'));

const FORMS = ['485APOS', '485BPOS', 'N-1A', 'S-1'];
const days = 14;
const end = new Date();
const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
const iso = (d) => d.toISOString().slice(0, 10);
const startDate = iso(start);
const endDate = iso(end);

const url =
  'https://efts.sec.gov/LATEST/search-index?q=ETF' +
  `&dateRange=custom&startdt=${startDate}&enddt=${endDate}` +
  `&forms=${FORMS.map(encodeURIComponent).join('%2C')}`;

try {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'ETFNewsDaily contact@etfnewsdaily.online' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error('HTTP ' + response.status);
  const raw = await response.json();
  if (!Array.isArray(raw.hits?.hits) || raw.timed_out || raw._shards?.failed) throw Error('Incomplete response');
  const seen = new Set();
  const rows = raw.hits.hits
    .filter((h) => String(h._source.sequence) === '1' && !seen.has(h._source.adsh) && seen.add(h._source.adsh))
    .map((h) => ({
      filer: h._source.display_names.join('; '),
      date: h._source.file_date,
      form: h._source.form,
      name: h._source.file_description || h._source.form,
      url:
        'https://www.sec.gov/Archives/edgar/data/' +
        Number(h._source.ciks[0]) +
        '/' +
        h._source.adsh.replaceAll('-', '') +
        '/' +
        h._source.adsh +
        '-index.html',
    }));
  if (!rows.length) throw Error('No primary records, preserve snapshot');
  await fs.writeFile(
    p + '.tmp',
    JSON.stringify(
      { ...old, asOf: new Date().toISOString(), windowStart: startDate, windowEnd: endDate, totalDocuments: raw.hits.total.value, rows, sourceUrl: url },
      null,
      2,
    ),
  );
  await fs.rename(p + '.tmp', p);
  console.log(`refresh: ${rows.length} rows, window ${startDate}..${endDate}`);
} catch (e) {
  console.error('Refresh failed; previous snapshot retained:', e.message);
  process.exitCode = 1;
}
