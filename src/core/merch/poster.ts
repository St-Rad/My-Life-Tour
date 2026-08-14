import { formatNumber } from '../format.js';
import { labelLines, totals } from './select.js';
import { escapeText } from './svg.js';
import { DISPLAY_FONT, MONO_FONT } from './types.js';
import type { ConcertList, MerchOptions } from './types.js';

const W = 600;
const H = 900;
const MAX_PER_COLUMN = 34;

export function posterSvg(concerts: ConcertList, options: MerchOptions): string {
  const { colorway: cw, title, tagline } = options;
  const lines = labelLines(concerts, options.labelFormat);
  const columns = lines.length > 22 ? 2 : 1;
  const capped = lines.slice(0, columns * MAX_PER_COLUMN);
  const hidden = lines.length - capped.length;
  const perColumn = Math.ceil(capped.length / columns);

  const lineHeight = perColumn > 28 ? 15.5 : perColumn > 20 ? 18 : 22;
  const fontSize = perColumn > 28 ? 10.5 : perColumn > 20 ? 12 : 13.5;
  const startY = 300;

  const column = (rows: string[], x: number) =>
    rows
      .map(
        (line, i) =>
          `<text x="${x}" y="${startY + i * lineHeight}" font-family="${MONO_FONT}" font-size="${fontSize}" fill="${cw.print}" letter-spacing="0.3">${escapeText(line)}</text>`,
      )
      .join('');

  const body =
    columns === 2
      ? column(capped.slice(0, perColumn), 90) + column(capped.slice(perColumn), 330)
      : column(capped, 70);

  const overflow =
    hidden > 0
      ? `<text x="${W / 2}" y="${startY + perColumn * lineHeight + 16}" text-anchor="middle" font-family="${MONO_FONT}" font-size="10" fill="${cw.accent}">+ ${hidden} more shows</text>`
      : '';

  const t = totals(concerts);

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${cw.garment}"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="${cw.accent}" stroke-width="2"/>
  <rect x="32" y="32" width="${W - 64}" height="${H - 64}" fill="none" stroke="${cw.print}" stroke-width="0.75" opacity="0.4"/>

  <text x="${W / 2}" y="120" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="56" fill="${cw.print}" letter-spacing="1">${escapeText(title)}</text>
  <text x="${W / 2}" y="152" text-anchor="middle" font-family="${MONO_FONT}" font-size="14" fill="${cw.accent}" letter-spacing="4">${escapeText(t.yearRange)}</text>
  <line x1="180" y1="180" x2="${W - 180}" y2="180" stroke="${cw.accent}" stroke-width="2"/>
  <text x="${W / 2}" y="210" text-anchor="middle" font-family="${MONO_FONT}" font-size="11" fill="${cw.print}" letter-spacing="3" opacity="0.8">${escapeText(tagline.toUpperCase())}</text>
  <text x="${W / 2}" y="260" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="18" fill="${cw.accent}" letter-spacing="2">TOUR DATES</text>

  ${body}${overflow}

  <line x1="60" y1="${H - 90}" x2="${W - 60}" y2="${H - 90}" stroke="${cw.print}" stroke-width="0.75" opacity="0.4"/>
  <text x="${W / 2}" y="${H - 58}" text-anchor="middle" font-family="${MONO_FONT}" font-size="12" fill="${cw.print}" letter-spacing="1">${t.shows} SHOWS · ${t.soldOut} SOLD OUT · ${formatNumber(t.attendance)} TOTAL ATTENDANCE</text>
</svg>`;
}
