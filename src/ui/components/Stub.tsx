import { useEffect, useState } from 'react';
import type { Concert } from '../../core/types.js';
import type { ImageStore } from '../../core/storage/types.js';
import { formatLong, formatNumber } from '../../core/format.js';
import { safeExternalUrl } from '../../core/url.js';
import './Stub.css';

interface StubProps {
  concert: Concert;
  /** Chronological index in the archive — printed as the stub's serial. */
  serial: number;
  images: ImageStore;
  onEdit: (concert: Concert) => void;
}

function useTicketImage(id: string | null, images: ImageStore): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    images.getUrl(id).then((resolved) => {
      if (!cancelled) setUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [id, images]);
  return url;
}

export function Stub({ concert, serial, images, onEdit }: StubProps) {
  const imageUrl = useTicketImage(concert.ticketImageId, images);
  const sourceUrl = safeExternalUrl(concert.source?.sourceUrl);

  return (
    <article className="stub">
      <div className="stub__head">
        <span className="stub__serial data">No. {String(serial).padStart(4, '0')}</span>
        {concert.soldOut === true && <span className="stub__stamp">Sold out</span>}
      </div>

      <div className="stub__art">
        {imageUrl ? (
          <img src={imageUrl} alt={`Ticket stub for ${concert.artist}`} />
        ) : (
          <p className="stub__art-empty label">No stub photo</p>
        )}
      </div>

      <div className="stub__body">
        <h3 className="stub__artist">{concert.artist}</h3>
        {concert.tour && <p className="stub__tour">{concert.tour}</p>}

        <dl className="stub__meta">
          <div>
            <dt className="label">Date</dt>
            <dd className="data">{formatLong(concert.date)}</dd>
          </div>
          <div>
            <dt className="label">Venue</dt>
            <dd className="data">{concert.venue || '—'}</dd>
          </div>
          <div>
            <dt className="label">City</dt>
            <dd className="data">{concert.city || '—'}</dd>
          </div>
          <div>
            <dt className="label">Capacity</dt>
            <dd className="data">
              {concert.attendance === null ? '—' : formatNumber(concert.attendance)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="stub__perf" role="presentation" />

      <div className="stub__foot">
        {concert.setlist.length > 0 ? (
          <details className="stub__setlist">
            <summary className="label">Setlist · {concert.setlist.length} songs</summary>
            <ol className="data">
              {concert.setlist.map((song, i) => (
                <li key={`${song}-${i}`}>{song}</li>
              ))}
            </ol>
          </details>
        ) : (
          <span className="label stub__no-setlist">No setlist</span>
        )}

        <div className="stub__actions">
          {sourceUrl && (
            <a
              className="stub__source label"
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {concert.source?.sourceName}
            </a>
          )}
          <button type="button" className="btn btn--quiet btn--small" onClick={() => onEdit(concert)}>
            Edit
          </button>
        </div>
      </div>
    </article>
  );
}
