// Build-time Open Graph image (1200x630 PNG) rendered from SVG with resvg.
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { fontOptions, hasFonts } from './og-fonts.mjs';

const font = fontOptions({ defaultFontFamily: 'Georgia' });
fs.mkdirSync('public/og', { recursive: true });
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#f4f2e9"/><path d="M70 90H1130M70 530H1130" stroke="#225b42" stroke-width="10"/><text x="70" y="180" font-size="34" fill="#225b42">ETF NEWS DAILY</text><text x="70" y="320" font-size="80" fill="#172c29">Small print.</text><text x="70" y="420" font-size="80" fill="#172c29">Long-term cost.</text></svg>';
if (!hasFonts(font)) {
  console.warn('[og] no font files found; keeping the existing image');
} else {
  fs.writeFileSync('public/og/default.png', new Resvg(svg, { font }).render().asPng());
}
