import type { Concert } from '../../core/types.js';
import { formatNumber } from '../../core/format.js';
import { totals } from '../../core/merch/select.js';
import './SeasonPass.css';

/**
 * Bars derived from the archive itself, so the pass belongs to this collection
 * and not to a stock graphic. Not a real symbology — an honest ornament that
 * changes as the archive grows, rather than a fake scannable code.
 */
function barWidths(seed: number, count: number): number[] {
  const widths: number[] = [];
  let x = seed || 1;
  for (let i = 0; i < count; i += 1) {
    x = (x * 1103515245 + 12345) % 2147483648;
    widths.push(1 + (x % 4));
  }
  return widths;
}

function Barcode({ seed }: { seed: number }) {
  const widths = barWidths(seed, 44);
  let cursor = 0;
  return (
    <svg className="pass__barcode" viewBox="0 0 132 34" role="presentation" aria-hidden="true">
      {widths.map((w, i) => {
        const x = cursor;
        cursor += w + 1;
        return i % 2 === 0 ? <rect key={i} x={x} y="0" width={w} height="34" /> : null;
      })}
    </svg>
  );
}

export function SeasonPass({ concerts }: { concerts: Concert[] }) {
  const t = totals(concerts);
  const artists = new Set(concerts.map((c) => c.artist.toLowerCase().trim())).size;

  return (
    <header className="pass">
      <div className="pass__main">
        <p className="pass__eyebrow">Season pass · admit one</p>
        <h1 className="pass__title">
          My Life
          <span className="pass__title-accent">Tour</span>
        </h1>
        <p className="pass__years">{t.yearRange || 'No dates yet'}</p>
      </div>

      <div className="pass__perf" role="presentation" />

      <dl className="pass__stats">
        <div className="pass__stat">
          <dt className="label">Shows</dt>
          <dd>{t.shows}</dd>
        </div>
        <div className="pass__stat">
          <dt className="label">Acts</dt>
          <dd>{artists}</dd>
        </div>
        <div className="pass__stat">
          <dt className="label">Sold out</dt>
          <dd>{t.soldOut}</dd>
        </div>
        <div className="pass__stat">
          <dt className="label">In the room</dt>
          <dd>{formatNumber(t.attendance)}</dd>
        </div>
        <Barcode seed={t.shows * 977 + artists * 31 + t.attendance} />
      </dl>
    </header>
  );
}
