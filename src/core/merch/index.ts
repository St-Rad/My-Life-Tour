import type { ConcertList, MerchOptions } from './types.js';
import { selectForMerch } from './select.js';
import { shirtSheetSvg, shirtSvg } from './shirt.js';
import { posterSvg } from './poster.js';
import { collageSvg } from './collage.js';

export * from './types.js';
export * from './colorways.js';
export * from './select.js';
export { shirtSvg, shirtSheetSvg, posterSvg, collageSvg };

export interface RenderedMerch {
  /** One panel per printed surface — a shirt yields front and back. */
  panels: { label: string; svg: string }[];
}

/** What the merch tab previews. */
export function renderMerch(concerts: ConcertList, options: MerchOptions): RenderedMerch {
  const selected = selectForMerch(concerts, options);
  const showWord = selected.length === 1 ? 'show' : 'shows';

  switch (options.kind) {
    case 'poster':
      return {
        panels: [
          {
            label: `Poster (${selected.length} ${showWord})`,
            svg: posterSvg(selected, options),
          },
        ],
      };
    case 'collage':
      return {
        panels: [
          {
            label: `Ticket collage (${selected.length} ${showWord})`,
            svg: collageSvg(selected, options),
          },
        ],
      };
    case 'shirt':
      return {
        panels: [
          { label: 'Front', svg: shirtSvg(selected, 'front', options, concerts.length) },
          {
            label: `Back (${selected.length} ${showWord})`,
            svg: shirtSvg(selected, 'back', options, concerts.length),
          },
        ],
      };
  }
}

export interface MerchFile {
  filename: string;
  svg: string;
  mimeType: 'image/svg+xml';
}

/** What the download button writes. Returns data only — the platform layer
 *  decides whether that becomes a browser download or a native share sheet. */
export function exportMerch(concerts: ConcertList, options: MerchOptions): MerchFile {
  const selected = selectForMerch(concerts, options);
  const mimeType = 'image/svg+xml' as const;

  switch (options.kind) {
    case 'poster':
      return { filename: 'my-life-tour-poster.svg', svg: posterSvg(selected, options), mimeType };
    case 'collage':
      return {
        filename: 'my-life-tour-ticket-collage.svg',
        svg: collageSvg(selected, options),
        mimeType,
      };
    case 'shirt':
      return {
        filename: 'my-life-tour-shirt.svg',
        svg: shirtSheetSvg(selected, options, concerts.length),
        mimeType,
      };
  }
}
