import { formatNumber, formatShort } from '../format.js';
import { totals } from './select.js';
import { escapeAttr, escapeText, safeImageHref } from './svg.js';
import { DISPLAY_FONT, MONO_FONT } from './types.js';
import type { ConcertList, MerchOptions } from './types.js';

const MAX_TILES = 24;
const TILE_W = 150;
const IMG_H = 100;
const CAPTION_H = 44;
const GAP = 16;
const MARGIN_X = 40;
const HEADER_H = 150;
const FOOTER_H = 90;

export function collageSvg(concerts: ConcertList, options: MerchOptions): string {
  const { colorway: cw, title, tagline, images } = options;
  const tiles = concerts.slice(0, MAX_TILES);
  const hidden = concerts.length - tiles.length;

  const cols = Math.min(4, Math.max(1, tiles.length));
  const rows = Math.max(1, Math.ceil(tiles.length / cols));
  const width = MARGIN_X * 2 + cols * TILE_W + (cols - 1) * GAP;
  const height = HEADER_H + rows * (IMG_H + CAPTION_H) + (rows - 1) * GAP + FOOTER_H;

  const body = tiles
    .map((concert, i) => {
      const x = MARGIN_X + (i % cols) * (TILE_W + GAP);
      const y = HEADER_H + Math.floor(i / cols) * (IMG_H + CAPTION_H + GAP);
      const clipId = `tile-clip-${i}`;

      // Only an embeddable data URI survives export; anything else falls back
      // to the placeholder rather than producing a broken image on open.
      const href = concert.ticketImageId
        ? safeImageHref(images?.get(concert.ticketImageId))
        : null;

      const art = href
        ? `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${TILE_W}" height="${IMG_H}" rx="5"/></clipPath>
    <image href="${escapeAttr(href)}" x="${x}" y="${y}" width="${TILE_W}" height="${IMG_H}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
    <rect x="${x}" y="${y}" width="${TILE_W}" height="${IMG_H}" rx="5" fill="none" stroke="${cw.stroke}" stroke-width="1"/>`
        : `<rect x="${x}" y="${y}" width="${TILE_W}" height="${IMG_H}" rx="5" fill="none" stroke="${cw.print}" stroke-width="1" stroke-dasharray="4 3" opacity="0.5"/>
    <text x="${x + TILE_W / 2}" y="${y + IMG_H / 2 + 4}" text-anchor="middle" font-family="${MONO_FONT}" font-size="9" fill="${cw.print}" opacity="0.5" letter-spacing="1">NO TICKET</text>`;

      const star =
        concert.soldOut === true
          ? `<text x="${x + TILE_W - 6}" y="${y + 14}" text-anchor="end" font-family="${MONO_FONT}" font-size="8" fill="${cw.accent}" font-weight="700">★</text>`
          : '';

      const caption = `<text x="${x + TILE_W / 2}" y="${y + IMG_H + 16}" text-anchor="middle" font-family="${MONO_FONT}" font-size="10" fill="${cw.print}" letter-spacing="0.3">${escapeText(concert.artist.slice(0, 20))}</text>
    <text x="${x + TILE_W / 2}" y="${y + IMG_H + 29}" text-anchor="middle" font-family="${MONO_FONT}" font-size="8.5" fill="${cw.print}" opacity="0.6" letter-spacing="0.5">${escapeText(formatShort(concert.date))}</text>`;

      return art + star + caption;
    })
    .join('\n  ');

  const overflow =
    hidden > 0
      ? `<text x="${width / 2}" y="${HEADER_H + rows * (IMG_H + CAPTION_H) + (rows - 1) * GAP + 22}" text-anchor="middle" font-family="${MONO_FONT}" font-size="10" fill="${cw.accent}">+ ${hidden} more shows not pictured</text>`
      : '';

  const t = totals(concerts);

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="${cw.garment}"/>
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="${cw.accent}" stroke-width="2"/>

  <text x="${width / 2}" y="70" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="34" fill="${cw.print}" letter-spacing="1">${escapeText(title)}</text>
  <text x="${width / 2}" y="94" text-anchor="middle" font-family="${MONO_FONT}" font-size="10" fill="${cw.accent}" letter-spacing="3">${escapeText(tagline.toUpperCase())}</text>
  <line x1="${width / 2 - 100}" y1="112" x2="${width / 2 + 100}" y2="112" stroke="${cw.accent}" stroke-width="1.5"/>

  ${body}
  ${overflow}

  <line x1="40" y1="${height - 64}" x2="${width - 40}" y2="${height - 64}" stroke="${cw.print}" stroke-width="0.75" opacity="0.4"/>
  <text x="${width / 2}" y="${height - 38}" text-anchor="middle" font-family="${MONO_FONT}" font-size="11" fill="${cw.print}" letter-spacing="1">${t.shows} SHOWS · ${t.soldOut} SOLD OUT · ${formatNumber(t.attendance)} TOTAL ATTENDANCE</text>
</svg>`;
}
