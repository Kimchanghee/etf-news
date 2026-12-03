// Per-page Open Graph images (1200x630 PNG) rewritten into dist/ after the build.
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { fontOptions, hasFonts } from './og-fonts.mjs';

const font = fontOptions({ defaultFontFamily: 'Georgia' });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
}

if (!hasFonts(font)) {
  console.warn('[page-og] no font files found; keeping the existing images');
} else {
  for (const p of walk('dist').filter((p) => p.endsWith('.html'))) {
    const h = fs.readFileSync(p, 'utf8');
    const title = h.match(/<title>(.*?)<\/title>/s)[1].replaceAll('&amp;', '&');
    const image = h.match(/property="og:image" content="([^"]+)"/)[1];
    const words = title.split(' ');
    const lines = [''];
    for (const w of words) {
      if ((lines.at(-1) + ' ' + w).length > 29) lines.push(w);
      else lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + w;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#f4f2e9"/><path d="M70 90H1130M70 550H1130" stroke="#225b42" stroke-width="10"/><text x="70" y="160" font-size="30" fill="#225b42">ETF NEWS DAILY / THE FEE METER</text>${lines.map((t, i) => `<text x="70" y="${260 + i * 76}" font-size="60" fill="#172c29">${esc(t)}</text>`).join('')}</svg>`;
    fs.writeFileSync('dist' + new URL(image).pathname, new Resvg(svg, { font }).render().asPng());
  }
}
