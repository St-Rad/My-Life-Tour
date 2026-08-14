import type { Concert } from '../types.js';

export interface Colorway {
  id: string;
  name: string;
  garment: string;
  print: string;
  accent: string;
  stroke: string;
}

export type MerchKind = 'shirt' | 'poster' | 'collage';
export type SortOrder = 'asc' | 'desc' | 'city';
export type LabelFormat = 'city' | 'venue';

/**
 * Everything the generators need, passed explicitly.
 *
 * v1 read these straight out of the DOM inside the SVG builders
 * (`document.getElementById('posterTagline').value`), which made the merch code
 * untestable, unusable outside a browser, and impossible to reuse on native.
 */
export interface MerchOptions {
  kind: MerchKind;
  colorway: Colorway;
  title: string;
  tagline: string;
  sortOrder: SortOrder;
  labelFormat: LabelFormat;
  soldOutOnly: boolean;
  /**
   * Ticket images resolved to data URIs, keyed by `Concert.ticketImageId`.
   *
   * Must be data URIs rather than object URLs: an exported `.svg` is opened
   * outside this app, where a `blob:` reference points at nothing. Resolving
   * happens before generation so these functions stay pure.
   */
  images?: ReadonlyMap<string, string>;
}

/** Fonts are named in the SVG but come from a stylesheet in-app. Exported
 *  files land on machines without them, so every family carries a fallback. */
export const DISPLAY_FONT = "Anton, 'Arial Narrow', Impact, sans-serif";
export const MONO_FONT = "'JetBrains Mono', ui-monospace, 'Courier New', monospace";

export type ConcertList = readonly Concert[];
