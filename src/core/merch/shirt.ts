import { labelLines } from './select.js';
import { escapeText } from './svg.js';
import { DISPLAY_FONT, MONO_FONT } from './types.js';
import type { ConcertList, MerchOptions } from './types.js';

/*
  Garment outline, traced clockwise from the left shoulder.

  v1's path ran to y=-10 — above the top of its own viewBox — so the collar was
  sliced flat, and its body was 220 wide by 375 long (0.59), which reads as a
  tunic. A real tee is about 0.70: this body is 240 by 340.

  Bounds are x 32..408 and y 52..404 inside a 440x460 viewBox, which centres the
  garment horizontally with even margins.
*/
const SHIRT_BODY = [
  'M100,64', // left shoulder
  'L178,52', // shoulder seam to neck
  'Q220,90 262,52', // neckline
  'L340,64', // right shoulder
  'L408,100', // right sleeve, outer top
  'L386,176', // right cuff
  'L340,158', // right underarm
  'L340,404', // right side to hem
  'L100,404', // hem
  'L100,158', // left side up to underarm
  'L54,176', // left cuff
  'L32,100', // left sleeve, outer top
  'Z',
].join(' ');

const VIEWBOX = { w: 440, h: 460 };

/** The back list is capped to what actually fits between the shoulders and the
 *  hem. v1 allowed 26 lines, which ran off the bottom of the garment. */
const MAX_BACK_LINES = 18;

export type ShirtSide = 'front' | 'back';

/* The print block is centred in the chest panel (y 64..404), not floated near
   the collar the way v1 left it. */
function frontArt(showCount: number, options: MerchOptions): string {
  const { colorway: cw, title } = options;
  return `
    <text x="220" y="164" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="30" fill="${cw.print}" letter-spacing="0.5">${escapeText(title)}</text>
    <line x1="160" y1="184" x2="280" y2="184" stroke="${cw.accent}" stroke-width="3"/>
    <text x="220" y="212" text-anchor="middle" font-family="${MONO_FONT}" font-size="12" fill="${cw.accent}" letter-spacing="2">LIVE ARCHIVE</text>
    <text x="220" y="292" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="60" fill="${cw.print}">${showCount}</text>
    <text x="220" y="316" text-anchor="middle" font-family="${MONO_FONT}" font-size="10" fill="${cw.print}" letter-spacing="3">${showCount === 1 ? 'SHOW' : 'SHOWS'} AND COUNTING</text>`;
}

function backArt(concerts: ConcertList, options: MerchOptions): string {
  const { colorway: cw } = options;
  const lines = labelLines(concerts, options.labelFormat);
  const shown = lines.slice(0, MAX_BACK_LINES);
  const dense = shown.length > 13;
  const lineHeight = dense ? 12.5 : 15;
  const fontSize = dense ? 9 : 10.5;
  const startY = 162;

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
    <text x="220" y="126" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="19" fill="${cw.accent}" letter-spacing="2">TOUR DATES</text>
    <line x1="158" y1="140" x2="282" y2="140" stroke="${cw.print}" stroke-width="1.5" opacity="0.5"/>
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

  return `<svg viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" xmlns="http://www.w3.org/2000/svg">
  <path d="${SHIRT_BODY}" fill="${cw.garment}" stroke="${cw.stroke}" stroke-width="2" stroke-linejoin="round"/>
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

  // Two garments side by side with a shared margin. The ground is the print
  // colour rather than the garment colour — filling it with the garment made
  // a bone shirt vanish into its own background.
  const sheetW = VIEWBOX.w * 2 + 60;
  return `<svg viewBox="0 0 ${sheetW} ${VIEWBOX.h}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${sheetW}" height="${VIEWBOX.h}" fill="${options.colorway.print}"/>
  <g transform="translate(20,0)">${inner('front')}</g>
  <g transform="translate(${VIEWBOX.w + 40},0)">${inner('back')}</g>
</svg>`;
}
