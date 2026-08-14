import { describe, expect, it } from 'vitest';
import type { Concert } from '../types.js';
import { emptyConcert } from '../concert.js';
import { DEFAULT_COLORWAY } from './colorways.js';
import { exportMerch, renderMerch } from './index.js';
import { labelLines, selectForMerch, totals } from './select.js';
import type { MerchOptions } from './types.js';

function show(overrides: Partial<Concert>): Concert {
  return { ...emptyConcert(), artist: 'Act', date: '2020-01-01', city: 'Columbus, OH', ...overrides };
}

const baseOptions: MerchOptions = {
  kind: 'shirt',
  colorway: DEFAULT_COLORWAY,
  title: 'MY LIFE TOUR',
  tagline: 'ONE FAN. EVERY SHOW.',
  sortOrder: 'asc',
  labelFormat: 'city',
  soldOutOnly: false,
};

const archive: Concert[] = [
  show({ artist: 'boygenius', date: '2023-06-14', city: 'Columbus, OH', soldOut: true, attendance: 18000 }),
  show({ artist: 'The Doors', date: '1968-03-22', city: 'Detroit, MI', soldOut: null }),
  show({ artist: 'Fugazi', date: '1991-11-04', city: 'Austin, TX', soldOut: false, attendance: 1200 }),
];

describe('selectForMerch', () => {
  it('sorts chronologically', () => {
    const result = selectForMerch(archive, { sortOrder: 'asc', soldOutOnly: false });
    expect(result.map((c) => c.date)).toEqual(['1968-03-22', '1991-11-04', '2023-06-14']);
  });

  it('sorts reverse chronologically', () => {
    const result = selectForMerch(archive, { sortOrder: 'desc', soldOutOnly: false });
    expect(result.map((c) => c.date)).toEqual(['2023-06-14', '1991-11-04', '1968-03-22']);
  });

  it('keeps only confirmed sold-out shows, excluding unknowns', () => {
    // `null` means never recorded, so it must not be printed with a ★.
    const result = selectForMerch(archive, { sortOrder: 'asc', soldOutOnly: true });
    expect(result.map((c) => c.artist)).toEqual(['boygenius']);
  });

  it('does not mutate the input array', () => {
    const original = [...archive];
    selectForMerch(archive, { sortOrder: 'desc', soldOutOnly: false });
    expect(archive).toEqual(original);
  });
});

describe('labelLines', () => {
  it('formats city and date, starring only confirmed sold-out shows', () => {
    expect(labelLines([archive[0]!], 'city')).toEqual(['COLUMBUS, OH · 06.14.23  ★']);
    expect(labelLines([archive[2]!], 'city')).toEqual(['AUSTIN, TX · 11.04.91']);
  });

  it('omits the separator when a venue is missing', () => {
    const line = labelLines([show({ venue: '', city: 'Austin, TX' })], 'venue')[0];
    expect(line).not.toContain('—');
  });
});

describe('totals', () => {
  it('sums attendance treating unknown as zero, not NaN', () => {
    expect(totals(archive).attendance).toBe(19200);
  });

  it('builds a year range', () => {
    expect(totals(archive).yearRange).toBe('1968 — 2023');
  });

  it('collapses a single-year range', () => {
    expect(totals([archive[0]!]).yearRange).toBe('2023');
  });

  it('handles an empty archive', () => {
    expect(totals([])).toMatchObject({ shows: 0, attendance: 0, yearRange: '' });
  });
});

describe('renderMerch', () => {
  it('produces front and back panels for a shirt', () => {
    const result = renderMerch(archive, baseOptions);
    expect(result.panels.map((p) => p.label)).toEqual(['Front', 'Back (3 shows)']);
  });

  it('prints the whole-archive count on the front even when filtered', () => {
    // v1 read a global for the front count, so the front and back disagreed
    // whenever the sold-out filter narrowed the list.
    const result = renderMerch(archive, { ...baseOptions, soldOutOnly: true });
    expect(result.panels[0]?.svg).toContain('>3</text>');
    expect(result.panels[1]?.label).toBe('Back (1 show)');
  });

  it('produces a single panel for a poster', () => {
    const result = renderMerch(archive, { ...baseOptions, kind: 'poster' });
    expect(result.panels).toHaveLength(1);
  });

  it('emits well-formed SVG roots', () => {
    for (const kind of ['shirt', 'poster', 'collage'] as const) {
      for (const panel of renderMerch(archive, { ...baseOptions, kind }).panels) {
        expect(panel.svg.trimStart()).toMatch(/^<svg /);
        expect(panel.svg.trimEnd()).toMatch(/<\/svg>$/);
      }
    }
  });

  it('keeps the shirt artwork inside the garment outline', () => {
    // v1's path ran to y=-10, outside its own viewBox, so the collar was
    // clipped. Every drawn coordinate must now sit within the canvas.
    const svg = renderMerch(archive, baseOptions).panels[0]!.svg;
    const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
    const [, w, h] = viewBox!.map(Number) as [number, number, number];

    const ys = [...svg.matchAll(/\sy="(-?[\d.]+)"/g)].map((m) => Number(m[1]));
    const xs = [...svg.matchAll(/\sx="(-?[\d.]+)"/g)].map((m) => Number(m[1]));
    const pathCoords = [...svg.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)];

    expect(Math.min(...ys, ...pathCoords.map((m) => Number(m[2])))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys, ...pathCoords.map((m) => Number(m[2])))).toBeLessThanOrEqual(h);
    expect(Math.min(...xs, ...pathCoords.map((m) => Number(m[1])))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs, ...pathCoords.map((m) => Number(m[1])))).toBeLessThanOrEqual(w);
  });

  it('caps the back list and marks the remainder instead of running past the hem', () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      show({ artist: `Act ${i}`, date: `19${70 + i}-06-01`, city: 'Austin, TX' }),
    );
    const back = renderMerch(many, baseOptions).panels[1]!.svg;
    const rows = [...back.matchAll(/letter-spacing="0\.5"/g)].length;

    expect(rows).toBeLessThanOrEqual(18);
    expect(back).toContain('more');
  });

  it('gives the shirt a realistic width-to-length ratio', () => {
    // v1's body was 220 wide by 375 long (0.59), which reads as a tunic.
    const svg = renderMerch(archive, baseOptions).panels[0]!.svg;
    const body = /L(\d+),404 L(\d+),404/.exec(svg);
    expect(body).not.toBeNull();
    const width = Math.abs(Number(body![1]) - Number(body![2]));
    expect(width / (404 - 64)).toBeGreaterThan(0.65);
  });

  it('escapes markup in user-supplied text', () => {
    const result = renderMerch(archive, { ...baseOptions, title: '<script>x</script>' });
    expect(result.panels[0]?.svg).not.toContain('<script>');
    expect(result.panels[0]?.svg).toContain('&lt;script&gt;');
  });
});

describe('collage images', () => {
  const withImage = [show({ artist: 'boygenius', ticketImageId: 'img-1' })];

  it('embeds a data URI when one is supplied', () => {
    const result = renderMerch(withImage, {
      ...baseOptions,
      kind: 'collage',
      images: new Map([['img-1', 'data:image/webp;base64,AAAA']]),
    });
    expect(result.panels[0]?.svg).toContain('data:image/webp;base64,AAAA');
    expect(result.panels[0]?.svg).not.toContain('NO TICKET');
  });

  it('falls back to a placeholder for a blob: URL that would not survive export', () => {
    const result = renderMerch(withImage, {
      ...baseOptions,
      kind: 'collage',
      images: new Map([['img-1', 'blob:http://localhost/abc']]),
    });
    expect(result.panels[0]?.svg).toContain('NO TICKET');
  });

  it('falls back to a placeholder when no image is resolved', () => {
    const result = renderMerch(withImage, { ...baseOptions, kind: 'collage' });
    expect(result.panels[0]?.svg).toContain('NO TICKET');
  });
});

describe('exportMerch', () => {
  it('names files per merch kind', () => {
    expect(exportMerch(archive, baseOptions).filename).toBe('my-life-tour-shirt.svg');
    expect(exportMerch(archive, { ...baseOptions, kind: 'poster' }).filename).toBe(
      'my-life-tour-poster.svg',
    );
  });

  it('puts both shirt sides in one exported file', () => {
    const svg = exportMerch(archive, baseOptions).svg;
    expect(svg).toContain('LIVE ARCHIVE');
    expect(svg).toContain('TOUR DATES');
  });

  it('produces a single root element for the shirt sheet', () => {
    const svg = exportMerch(archive, baseOptions).svg;
    expect(svg.match(/<svg /g)).toHaveLength(1);
  });

  it('carries font fallbacks so exported files render off-machine', () => {
    // The SVG names Anton and JetBrains Mono, which are loaded by a stylesheet
    // in-app and absent everywhere else.
    expect(exportMerch(archive, baseOptions).svg).toContain('sans-serif');
  });
});
