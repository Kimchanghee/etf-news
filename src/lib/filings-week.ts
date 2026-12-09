// "New and changed this week" view over the committed SEC search snapshot (src/data/filings.json).
// Uses only the rows in the snapshot. Search metadata carries no fee fields, so fee changes are never inferred.

export type FilingRow = { filer: string; date: string; form: string; name: string; url: string };

export const FORM_NOTES: Record<string, string> = {
  'N-1A': 'Initial registration statement for an open-end fund, including most ETFs organized under the Investment Company Act.',
  'S-1': 'Securities Act registration statement. ETF-keyword matches here are often exchange-traded products that are not registered funds, such as some commodity trusts.',
  '485APOS': 'Post-effective amendment under Rule 485(a). It is not effective on filing; trusts use it for changes that need SEC staff review, such as adding a new fund series or making material changes.',
  '485BPOS': 'Post-effective amendment under Rule 485(b), effective on filing or a stated date. Commonly used for annual updates, non-material changes and to set the effective date of an earlier 485(a) filing.',
};

const day = 86400000;
export const registrantName = (filer: string) => filer.replace(/\s*\(CIK \d+\)\s*$/, '').replace(/\s+/g, ' ').trim();

/** Rows filed in the last `days` days of the snapshot window (windowEnd inclusive), newest first. */
export function recentFilings(data: { windowEnd: string; rows: FilingRow[] }, days = 7) {
  const end = Date.parse(data.windowEnd + 'T00:00:00Z');
  const start = new Date(end - (days - 1) * day).toISOString().slice(0, 10);
  const rows = data.rows.filter((r) => r.date >= start && r.date <= data.windowEnd).sort((a, b) => b.date.localeCompare(a.date) || a.filer.localeCompare(b.filer));
  const byForm: Record<string, number> = {};
  for (const r of rows) byForm[r.form] = (byForm[r.form] || 0) + 1;
  const registrants = [...new Set(rows.map((r) => registrantName(r.filer)))];
  return { start, end: data.windowEnd, rows, byForm, registrants };
}
