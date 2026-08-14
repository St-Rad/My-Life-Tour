import { labelLines } from './select.js';
import { escapeText } from './svg.js';
import { DISPLAY_FONT, MONO_FONT } from './types.js';
import type { ConcertList, MerchOptions } from './types.js';

const SHIRT_BODY =
  'M110,40 L110,15 Q150,-10 220,-10 Q290,-10 330,15 L330,40 ' +
  'L400,80 L370,150 L330,125 L330,500 L110,500 L110,125 L70,150 L40,80 Z';

const MAX_BACK_LINES = 26;

export type ShirtSide = 'front' | 'back';

function frontArt(showCount: number, options: MerchOptions): string {
  const { colorway: cw, title } = options;
  return `
    <text x="220" y="180" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="34" fill="${cw.print}" letter-spacing="1">${escapeText(title)}</text>
    <line x1="150" y1="205" x2="290" y2="205" stroke="${cw.accent}" stroke-width="3"/>
    <text x="220" y="240" text-anchor="middle" font-family="${MONO_FONT}" font-size="13" fill="${cw.accent}" letter-spacing="2">LIVE ARCHIVE</text>
    <text x="220" y="310" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="64" fill="${cw.print}">${showCount}</text>
    <text x="220" y="332" text-anchor="middle" font-family="${MONO_FONT}" font-size="11" fill="${cw.print}" letter-spacing="3">${showCount === 1 ? 'SHOW' : 'SHOWS'} AND COUNTING</text>`;
}

function backArt(concerts: ConcertList, options: MerchOptions): string {
  const { colorway: cw } = options;
  const lines = labelLines(concerts, options.labelFormat);
  const shown = lines.slice(0, MAX_BACK_LINES);
  const dense = shown.length > 18;
  const lineHeight = dense ? 13 : 15.5;
  const fontSize = dense ? 9.5 : 10.5;
  const startY = 130;

  const rows = shown
    .map(
      (line, i) =>
        `<text x="220" y="${startY + i * lineHeight}" text-anchor="middle" font-family="${MONO_FONT}" font-size="${fontSize}" fill="${cw.print}" letter-spacing="0.5">${escapeText(line)}</text>`,
    )
    .join('');

  const hidden = lines.length - shown.length;
  const overflow =
    hidden > 0
      ? `<text x="220" y="${startY + shown.length * lineHeight + 10}" text-anchor="middle" font-family="${MONO_FONT}" font-size="9" fill="${cw.accent}">+ ${hidden} more</text>`
      : '';

  return `
    <text x="220" y="70" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="20" fill="${cw.accent}" letter-spacing="2">TOUR DATES</text>
    <line x1="150" y1="85" x2="290" y2="85" stroke="${cw.print}" stroke-width="1.5" opacity="0.5"/>
    ${rows}${overflow}`;
}

/**
 * One side of a shirt.
 *
 * `totalShowCount` is passed separately because the front prints the size of
 * the *whole archive*, while the back lists only the filtered selection. v1
 * read `state.concerts.length` from a global here, which meant the front and
 * back silently disagreed whenever the sold-out filter was on.
 */
export function shirtSvg(
  concerts: ConcertList,
  side: ShirtSide,
  options: MerchOptions,
  totalShowCount: number,
): string {
  const { colorway: cw } = options;
  const art = side === 'front' ? frontArt(totalShowCount, options) : backArt(concerts, options);

  return `<svg viewBox="0 0 440 520" xmlns="http://www.w3.org/2000/svg">
  <path d="${SHIRT_BODY}" fill="${cw.garment}" stroke="${cw.stroke}" stroke-width="2"/>
  <g>${art}</g>
</svg>`;
}

/** Front and back side by side, for the downloadable file. */
export function shirtSheetSvg(
  concerts: ConcertList,
  options: MerchOptions,
  totalShowCount: number,
): string {
  const inner = (side: ShirtSide) =>
    shirtSvg(concerts, side, options, totalShowCount)
      .replace(/^<svg[^>]*>/, '')
      .replace(/<\/svg>$/, '');

  return `<svg viewBox="0 0 920 520" xmlns="http://www.w3.org/2000/svg">
  <rect width="920" height="520" fill="${options.colorway.garment}"/>
  <g transform="translate(20,0)">${inner('front')}</g>
  <g transform="translate(480,0)">${inner('back')}</g>
</svg>`;
}
