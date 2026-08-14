import { useEffect, useMemo, useState } from 'react';
import type { Concert } from '../../core/types.js';
import type { ImageStore } from '../../core/storage/types.js';
import {
  COLORWAYS,
  DEFAULT_COLORWAY,
  colorwayById,
  exportMerch,
  renderMerch,
} from '../../core/merch/index.js';
import type { LabelFormat, MerchKind, MerchOptions, SortOrder } from '../../core/merch/index.js';
import './MerchLab.css';

/**
 * Ticket photos are held as blobs, but an exported SVG opened elsewhere cannot
 * resolve a blob: URL. Reading them into data URIs is the one async step the
 * otherwise-pure generators need done for them.
 */
function useImageDataUris(concerts: Concert[], images: ImageStore, enabled: boolean) {
  const [map, setMap] = useState<ReadonlyMap<string, string>>(new Map());
  const ids = concerts
    .map((c) => c.ticketImageId)
    .filter((id): id is string => id !== null)
    .join(',');

  useEffect(() => {
    if (!enabled || !ids) {
      setMap(new Map());
      return;
    }
    let cancelled = false;
    void (async () => {
      const next = new Map<string, string>();
      for (const id of ids.split(',')) {
        const url = await images.getUrl(id);
        if (!url) continue;
        try {
          const blob = await (await fetch(url)).blob();
          const dataUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
          next.set(id, dataUri);
        } catch {
          // A stub we cannot read just renders as the placeholder.
        }
      }
      if (!cancelled) setMap(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [ids, images, enabled]);

  return map;
}

export function MerchLab({ concerts, images }: { concerts: Concert[]; images: ImageStore }) {
  const [kind, setKind] = useState<MerchKind>('shirt');
  const [colorwayId, setColorwayId] = useState(DEFAULT_COLORWAY.id);
  const [title, setTitle] = useState('MY LIFE TOUR');
  const [tagline, setTagline] = useState('ONE FAN. EVERY SHOW.');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [labelFormat, setLabelFormat] = useState<LabelFormat>('city');
  const [soldOutOnly, setSoldOutOnly] = useState(false);

  const imageMap = useImageDataUris(concerts, images, kind === 'collage');

  const options: MerchOptions = useMemo(
    () => ({
      kind,
      colorway: colorwayById(colorwayId),
      title,
      tagline,
      sortOrder,
      labelFormat,
      soldOutOnly,
      images: imageMap,
    }),
    [kind, colorwayId, title, tagline, sortOrder, labelFormat, soldOutOnly, imageMap],
  );

  const rendered = useMemo(() => renderMerch(concerts, options), [concerts, options]);

  const download = () => {
    const file = exportMerch(concerts, options);
    const blob = new Blob([file.svg], { type: file.mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (concerts.length === 0) {
    return (
      <div className="archive-empty">
        <h3>Nothing to print yet</h3>
        <p>Log a few shows and they’ll turn into a shirt, a poster, or a wall of stubs.</p>
      </div>
    );
  }

  return (
    <div className="lab">
      <aside className="lab__controls">
        <fieldset className="lab__group">
          <legend className="label">Make</legend>
          <div className="lab__segmented">
            {(['shirt', 'poster', 'collage'] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`lab__segment ${kind === option ? 'is-active' : ''}`}
                onClick={() => setKind(option)}
                aria-pressed={kind === option}
              >
                {option === 'collage' ? 'Stub wall' : option}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="lab__group">
          <legend className="label">Colourway</legend>
          <div className="lab__swatches">
            {COLORWAYS.map((cw) => (
              <button
                key={cw.id}
                type="button"
                className={`lab__swatch ${colorwayId === cw.id ? 'is-active' : ''}`}
                style={{ background: cw.garment, borderColor: cw.stroke }}
                onClick={() => setColorwayId(cw.id)}
                aria-label={cw.name}
                aria-pressed={colorwayId === cw.id}
              >
                <span style={{ background: cw.print }} />
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>

        {kind !== 'shirt' && (
          <label className="field">
            <span className="label">Tagline</span>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </label>
        )}

        <label className="field">
          <span className="label">Order</span>
          <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as SortOrder)}>
            <option value="asc">Oldest first</option>
            <option value="desc">Newest first</option>
            <option value="city">By city</option>
          </select>
        </label>

        <label className="field">
          <span className="label">Date lines show</span>
          <select
            value={labelFormat}
            onChange={(e) => setLabelFormat(e.target.value as LabelFormat)}
          >
            <option value="city">City</option>
            <option value="venue">Venue and city</option>
          </select>
        </label>

        <label className="checkline">
          <input
            type="checkbox"
            checked={soldOutOnly}
            onChange={(e) => setSoldOutOnly(e.target.checked)}
          />
          Sold-out shows only
        </label>

        <button type="button" className="btn" onClick={download}>
          Download SVG
        </button>
      </aside>

      <div className="lab__stage">
        {rendered.panels.map((panel) => (
          <figure key={panel.label} className={`lab__panel lab__panel--${kind}`}>
            <div
              className="lab__art"
              // Generated by our own pure functions from validated data, with
              // every user string escaped in core/merch/svg.ts.
              dangerouslySetInnerHTML={{ __html: panel.svg }}
            />
            <figcaption className="label">{panel.label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
