import { useMemo, useState } from 'react';
import type { Concert, ShowCandidate } from '../core/types.js';
import type { ConcertStore, ImageStore } from '../core/storage/types.js';
import { fromCandidate } from '../core/concert.js';
import { compareByDate } from '../core/format.js';
import { createRegistry } from '../core/sources/registry.js';
import { useArchive } from './hooks/useArchive.js';
import { useLookup } from './hooks/useLookup.js';
import { SeasonPass } from './components/SeasonPass.js';
import { Stub } from './components/Stub.js';
import { ShowDialog } from './components/ShowDialog.js';
import { LookupPanel } from './components/LookupPanel.js';
import { MerchLab } from './components/MerchLab.js';
import './App.css';

type Tab = 'archive' | 'search' | 'merch';

const TABS: { id: Tab; text: string }[] = [
  { id: 'archive', text: 'Archive' },
  { id: 'search', text: 'Find a show' },
  { id: 'merch', text: 'Merch' },
];

export function App({ store, images }: { store: ConcertStore; images: ImageStore }) {
  const archive = useArchive(store, images);
  const registry = useMemo(() => createRegistry(), []);
  const lookup = useLookup(registry);

  const [tab, setTab] = useState<Tab>('archive');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Concert | null>(null);
  const [prefill, setPrefill] = useState<Concert | null>(null);

  // Chronological, oldest first, so the grid reads in the same direction as the
  // serial numbers printed on the stubs. Entry order is not show order.
  const chronological = useMemo(
    () => [...archive.concerts].sort((a, b) => compareByDate(a.date, b.date)),
    [archive.concerts],
  );

  const openNew = () => {
    setEditing(null);
    setPrefill(null);
    setDialogOpen(true);
  };

  const openEdit = (concert: Concert) => {
    setEditing(concert);
    setPrefill(null);
    setDialogOpen(true);
  };

  // From the Search tab: build a draft from the candidate and open the form so
  // the user confirms it rather than having it silently added.
  const useCandidate = (candidate: ShowCandidate) => {
    setEditing(null);
    setPrefill(fromCandidate(candidate));
    setDialogOpen(true);
  };

  return (
    <div className="shell">
      <SeasonPass concerts={archive.concerts} />

      <nav className="tabs" aria-label="Sections">
        <div className="tabs__list" role="tablist">
          {TABS.map((entry) => (
            <button
              key={entry.id}
              role="tab"
              aria-selected={tab === entry.id}
              className={`tab ${tab === entry.id ? 'is-active' : ''}`}
              onClick={() => setTab(entry.id)}
            >
              {entry.text}
            </button>
          ))}
        </div>
        {/* An action, not a tab, so it sits outside the tablist rather than
            inside it — a button among tabs breaks the role. */}
        <button type="button" className="btn btn--pop" onClick={openNew}>
          Log a show
        </button>
      </nav>

      {archive.error && (
        <p className="banner banner--error data" role="alert">
          {archive.error}
        </p>
      )}

      {tab === 'archive' && (
        <section aria-label="Archive">
          {archive.loading ? (
            <p className="data banner">Opening your archive…</p>
          ) : archive.concerts.length === 0 ? (
            <div className="archive-empty">
              <h3>The archive is empty</h3>
              <p>
                Log the first show you remember. Every one you add gets a number, in the order you
                saw them.
              </p>
              <button type="button" className="btn btn--pop" onClick={openNew}>
                Log a show
              </button>
            </div>
          ) : (
            <div className="stub-grid">
              {chronological.map((concert, i) => (
                <div key={concert.id} style={{ animationDelay: `${Math.min(i, 12) * 34}ms` }}>
                  <Stub
                    concert={concert}
                    serial={archive.serialOf(concert.id)}
                    images={images}
                    onEdit={openEdit}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'search' && (
        <section className="search-tab" aria-label="Find a show">
          <div className="search-tab__intro">
            <h2>Find a show</h2>
            <p>
              Searches setlist.fm first, then MusicBrainz. Capacity and sold-out status aren’t
              published by either, so you’ll add those yourself.
            </p>
          </div>
          <LookupPanel lookup={lookup} onUse={useCandidate} />
        </section>
      )}

      {tab === 'merch' && <MerchLab concerts={archive.concerts} images={images} />}

      <ShowDialog
        open={dialogOpen}
        concert={editing ?? prefill}
        images={images}
        lookup={lookup}
        onSave={archive.upsert}
        onDelete={archive.remove}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
