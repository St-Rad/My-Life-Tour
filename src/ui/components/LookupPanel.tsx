import { useState } from 'react';
import type { ShowCandidate, ShowQuery } from '../../core/types.js';
import type { Lookup } from '../hooks/useLookup.js';
import { formatLong } from '../../core/format.js';
import { safeExternalUrl } from '../../core/url.js';
import './LookupPanel.css';

interface LookupPanelProps {
  lookup: Lookup;
  initial?: ShowQuery;
  onUse: (candidate: ShowCandidate) => void;
  onCancel?: () => void;
}

/**
 * One search panel, used by both the Search tab and the show dialog.
 *
 * v1 duplicated this markup and drove both copies through a single function
 * that took six element IDs as arguments.
 */
export function LookupPanel({ lookup, initial, onUse, onCancel }: LookupPanelProps) {
  const [artist, setArtist] = useState(initial?.artist ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [venue, setVenue] = useState(initial?.venue ?? '');

  const searching = lookup.state.status === 'searching';

  const runSearch = () => {
    if (searching) return;
    void lookup.run({ artist, city, venue });
  };

  // Enter still searches, but this panel is deliberately not a <form>: it is
  // rendered inside the show dialog's form, and nested forms are invalid HTML —
  // the browser drops the inner one and the submit hits the dialog instead.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runSearch();
    }
  };

  return (
    <div className="lookup">
      <div className="field-row">
        <label className="field">
          <span className="label">Act</span>
          <input
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="boygenius"
          />
        </label>
        <label className="field">
          <span className="label">City</span>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Columbus, OH"
          />
        </label>
      </div>
      <label className="field">
        <span className="label">Venue — optional, narrows the search</span>
        <input
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Nationwide Arena"
        />
      </label>

      <div className="lookup__actions">
        <button type="button" className="btn btn--pulse" onClick={runSearch} disabled={searching}>
          {searching ? 'Searching…' : 'Search concert databases'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--quiet" onClick={onCancel}>
            Close
          </button>
        )}
      </div>

      <LookupResults lookup={lookup} onUse={onUse} />
    </div>
  );
}

function LookupResults({
  lookup,
  onUse,
}: {
  lookup: Lookup;
  onUse: (candidate: ShowCandidate) => void;
}) {
  const { state } = lookup;

  if (state.status === 'idle') return null;

  if (state.status === 'searching') {
    return <p className="lookup__status data">Checking setlist.fm, then MusicBrainz…</p>;
  }

  if (state.status === 'failed') {
    return (
      <p className="lookup__status lookup__status--error data">
        {state.message} You can still enter the show by hand.
      </p>
    );
  }

  if (state.results.length === 0) {
    return (
      <p className="lookup__status data">
        No matches. Try just the act and the city, or enter the show by hand.
      </p>
    );
  }

  return (
    <>
      <p className="lookup__status data">
        {state.results.length} {state.results.length === 1 ? 'match' : 'matches'}
        {state.sourceName ? ` from ${state.sourceName}` : ''}
      </p>
      <ul className="lookup__results">
        {state.results.map((candidate, i) => {
          const url = safeExternalUrl(candidate.provenance.sourceUrl);
          return (
            <li key={`${candidate.date}-${i}`} className="lookup__result">
              <div className="lookup__result-info">
                <p className="lookup__result-act">
                  {candidate.artist || 'Unknown act'}
                  {candidate.venue && <span> · {candidate.venue}</span>}
                </p>
                <p className="lookup__result-meta data">
                  {candidate.date ? formatLong(candidate.date) : 'Date unknown'}
                  {candidate.city && ` · ${candidate.city}`}
                  {candidate.setlist.length > 0 && ` · ${candidate.setlist.length} songs`}
                </p>
                {url && (
                  <a className="lookup__result-source label" href={url} target="_blank" rel="noopener noreferrer">
                    {candidate.provenance.sourceName}
                  </a>
                )}
              </div>
              <button type="button" className="btn btn--small" onClick={() => onUse(candidate)}>
                Use this
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
