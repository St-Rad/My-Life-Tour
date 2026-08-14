import { describe, expect, it } from 'vitest';
import { migrateArchive, migrateConcert } from './migrate.js';

/** A v1 record exactly as the old single-file app wrote it. */
const v1Record = {
  id: 'k2p9x',
  artist: 'boygenius',
  tour: 'The Record Tour',
  date: '2023-06-14',
  attendance: '18000',
  city: 'Columbus, OH',
  venue: 'Nationwide Arena',
  ticketImageUrl: 'https://example.com/stub.jpg',
  soldOut: true,
  setlist: ['Without You Without Them', '$20', 'Emily I’m Sorry'],
};

describe('migrateConcert', () => {
  it('converts attendance from string to number', () => {
    const migrated = migrateConcert(v1Record);
    expect(migrated?.attendance).toBe(18000);
  });

  it('handles comma-formatted attendance', () => {
    expect(migrateConcert({ ...v1Record, attendance: '18,000' })?.attendance).toBe(18000);
  });

  it('treats blank attendance as unknown, not zero', () => {
    expect(migrateConcert({ ...v1Record, attendance: '' })?.attendance).toBeNull();
  });

  it('preserves a confirmed sold-out flag', () => {
    expect(migrateConcert(v1Record)?.soldOut).toBe(true);
  });

  it('maps an unchecked v1 sold-out box to unknown rather than false', () => {
    // v1 had no third state, so `false` only ever meant "box not ticked",
    // which is not the same as verifying the show did not sell out.
    expect(migrateConcert({ ...v1Record, soldOut: false })?.soldOut).toBeNull();
  });

  it('parks the legacy remote image URL instead of dropping it', () => {
    const migrated = migrateConcert(v1Record);
    expect(migrated?.ticketImageId).toBeNull();
    expect(migrated?.legacyTicketImageUrl).toBe('https://example.com/stub.jpg');
  });

  it('omits the legacy URL field when v1 had no image', () => {
    expect(migrateConcert({ ...v1Record, ticketImageUrl: '' })).not.toHaveProperty(
      'legacyTicketImageUrl',
    );
  });

  it('keeps the original id so entries are not duplicated on re-import', () => {
    expect(migrateConcert(v1Record)?.id).toBe('k2p9x');
  });

  it('rejects records missing an artist', () => {
    expect(migrateConcert({ ...v1Record, artist: '   ' })).toBeNull();
  });

  it('rejects records with an unusable date', () => {
    expect(migrateConcert({ ...v1Record, date: 'sometime in 2023' })).toBeNull();
  });

  it('rejects non-objects', () => {
    expect(migrateConcert(null)).toBeNull();
    expect(migrateConcert('nope')).toBeNull();
  });
});

describe('migrateArchive', () => {
  it('drops unrecoverable records but keeps the rest', () => {
    const result = migrateArchive([v1Record, { artist: '', date: '' }, v1Record]);
    expect(result).toHaveLength(2);
  });

  it('returns empty for anything that is not an array', () => {
    expect(migrateArchive({ concerts: [] })).toEqual([]);
    expect(migrateArchive(undefined)).toEqual([]);
  });
});
