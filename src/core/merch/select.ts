import type { Concert } from '../types.js';
import { compareByDate, formatShort } from '../format.js';
import type { ConcertList, MerchOptions } from './types.js';

/** Applies the sold-out filter and sort order chosen in the merch controls. */
export function selectForMerch(
  concerts: ConcertList,
  options: Pick<MerchOptions, 'sortOrder' | 'soldOutOnly'>,
): Concert[] {
  const list = options.soldOutOnly
    ? concerts.filter((c) => c.soldOut === true)
    : [...concerts];

  switch (options.sortOrder) {
    case 'asc':
      return list.sort((a, b) => compareByDate(a.date, b.date));
    case 'desc':
      return list.sort((a, b) => compareByDate(b.date, a.date));
    case 'city':
      return list.sort(
        (a, b) => a.city.localeCompare(b.city) || compareByDate(a.date, b.date),
      );
  }
}

/** The `CITY, ST · 06.01.19 ★` lines printed down the back of a shirt. */
export function labelLines(
  concerts: ConcertList,
  labelFormat: MerchOptions['labelFormat'],
): string[] {
  return concerts.map((c) => {
    // With no venue recorded, fall back to the city alone rather than joining
    // it to itself — v1 printed "AUSTIN, TX — AUSTIN, TX" in this case.
    const label =
      labelFormat === 'venue' && c.venue ? `${c.venue} — ${c.city}`.replace(/ — $/, '') : c.city;
    const mark = c.soldOut === true ? '  ★' : '';
    return `${label.toUpperCase()} · ${formatShort(c.date)}${mark}`;
  });
}

export interface MerchTotals {
  shows: number;
  soldOut: number;
  attendance: number;
  yearRange: string;
}

export function totals(concerts: ConcertList): MerchTotals {
  const years = concerts
    .map((c) => Number(c.date.slice(0, 4)))
    .filter((y) => Number.isFinite(y) && y > 0);
  const min = years.length ? Math.min(...years) : null;
  const max = years.length ? Math.max(...years) : null;

  return {
    shows: concerts.length,
    soldOut: concerts.filter((c) => c.soldOut === true).length,
    attendance: concerts.reduce((sum, c) => sum + (c.attendance ?? 0), 0),
    yearRange: min === null ? '' : min === max ? `${min}` : `${min} — ${max}`,
  };
}
