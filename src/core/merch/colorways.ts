import type { Colorway } from './types.js';

export const COLORWAYS: readonly Colorway[] = [
  {
    id: 'blackout',
    name: 'Blackout',
    garment: '#0B0B0C',
    print: '#F1EDE4',
    accent: '#E8462A',
    stroke: '#2A2A2E',
  },
  {
    id: 'bone',
    name: 'Bone',
    garment: '#F1EDE4',
    print: '#0B0B0C',
    accent: '#E8462A',
    stroke: '#C9C5BA',
  },
  {
    id: 'phosphor',
    name: 'Phosphor',
    garment: '#14181A',
    print: '#B9FF66',
    accent: '#F1EDE4',
    stroke: '#2A2A2E',
  },
] as const;

export const DEFAULT_COLORWAY = COLORWAYS[0]!;

export function colorwayById(id: string): Colorway {
  return COLORWAYS.find((c) => c.id === id) ?? DEFAULT_COLORWAY;
}
