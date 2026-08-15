import { useEffect, useId, useRef, useState } from 'react';
import type { Concert, ShowCandidate } from '../../core/types.js';
import type { ImageStore } from '../../core/storage/types.js';
import {
  emptyConcert,
  newConcertId,
  parseAttendance,
  parseSetlist,
  validate,
} from '../../core/concert.js';
import { formatNumber } from '../../core/format.js';
import { LookupPanel } from './LookupPanel.js';
import type { Lookup } from '../hooks/useLookup.js';
import './ShowDialog.css';

interface ShowDialogProps {
  open: boolean;
  concert: Concert | null;
  images: ImageStore;
  lookup: Lookup;
  onSave: (concert: Concert) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

interface Draft {
  artist: string;
  tour: string;
  date: string;
  city: string;
  venue: string;
  attendance: string;
  soldOut: boolean | null;
  setlist: string;
}

function toDraft(concert: Concert | null): Draft {
  const c = concert ?? emptyConcert();
  return {
    artist: c.artist,
    tour: c.tour,
    date: c.date,
    city: c.city,
    venue: c.venue,
    attendance: c.attendance === null ? '' : String(c.attendance),
    soldOut: c.soldOut,
    setlist: c.setlist.join('\n'),
  };
}

export function ShowDialog({
  open,
  concert,
  images,
  lookup,
  onSave,
  onDelete,
  onClose,
}: ShowDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft>(() => toDraft(concert));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showLookup, setShowLookup] = useState(false);
  const [imageId, setImageId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const formId = useId();

  // Reset whenever the dialog opens on a different show.
  useEffect(() => {
    if (!open) return;
    setDraft(toDraft(concert));
    setErrors({});
    setShowLookup(false);
    lookup.reset();
    setImageId(concert?.ticketImageId ?? null);
    if (concert?.ticketImageId) {
      void images.getUrl(concert.ticketImageId).then(setImageUrl);
    } else {
      setImageUrl(null);
    }
    // `lookup` is stable per-render from useLookup but not referentially frozen;
    // depending on it here would reset the form on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, concert, images]);

  // <dialog> gives us the focus trap, Escape handling, and inert background
  // for free, which a div overlay does not.
  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const applyCandidate = (candidate: ShowCandidate) => {
    setDraft((d) => ({
      ...d,
      artist: candidate.artist || d.artist,
      tour: candidate.tour || d.tour,
      date: candidate.date ?? d.date,
      city: candidate.city || d.city,
      venue: candidate.venue || d.venue,
      setlist: candidate.setlist.length > 0 ? candidate.setlist.join('\n') : d.setlist,
    }));
    setShowLookup(false);
  };

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    const id = concert?.ticketImageId ?? newConcertId();
    await images.put(id, file);
    setImageId(id);
    setImageUrl(await images.getUrl(id));
  };

  const removeImage = async () => {
    if (imageId) await images.delete(imageId).catch(() => undefined);
    setImageId(null);
    setImageUrl(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Concert = {
      ...(concert ?? emptyConcert()),
      artist: draft.artist.trim(),
      tour: draft.tour.trim(),
      date: draft.date,
      city: draft.city.trim(),
      venue: draft.venue.trim(),
      attendance: parseAttendance(draft.attendance),
      soldOut: draft.soldOut,
      ticketImageId: imageId,
      setlist: parseSetlist(draft.setlist),
    };

    const result = validate(next);
    if (!result.ok) {
      setErrors(result.errors as Record<string, string>);
      return;
    }
    await onSave(next);
    onClose();
  };

  const editing = concert !== null;

  return (
    <dialog ref={dialogRef} className="dialog" onCancel={onClose} onClose={onClose}>
      <form id={formId} className="dialog__form" onSubmit={submit}>
        <header className="dialog__head">
          <h2>{editing ? 'Edit show' : 'Log a show'}</h2>
          <button type="button" className="dialog__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="dialog__body">
          <div className="field-row">
            <label className={`field ${errors.artist ? 'field--invalid' : ''}`}>
              <span className="label">Act</span>
              <input
                value={draft.artist}
                onChange={(e) => set('artist', e.target.value)}
                placeholder="boygenius"
                autoFocus
              />
              {errors.artist && <span className="field__error">{errors.artist}</span>}
            </label>
            <label className="field">
              <span className="label">Tour</span>
              <input
                value={draft.tour}
                onChange={(e) => set('tour', e.target.value)}
                placeholder="The Record Tour"
              />
            </label>
          </div>

          <div className="field-row">
            <label className={`field ${errors.date ? 'field--invalid' : ''}`}>
              <span className="label">Date</span>
              <input type="date" value={draft.date} onChange={(e) => set('date', e.target.value)} />
              {errors.date && <span className="field__error">{errors.date}</span>}
            </label>
            <label className={`field ${errors.city ? 'field--invalid' : ''}`}>
              <span className="label">City</span>
              <input
                value={draft.city}
                onChange={(e) => set('city', e.target.value)}
                placeholder="Columbus, OH"
              />
              {errors.city && <span className="field__error">{errors.city}</span>}
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span className="label">Venue</span>
              <input
                value={draft.venue}
                onChange={(e) => set('venue', e.target.value)}
                placeholder="Nationwide Arena"
              />
            </label>
            <label className={`field ${errors.attendance ? 'field--invalid' : ''}`}>
              <span className="label">Capacity</span>
              <input
                inputMode="numeric"
                value={draft.attendance}
                onChange={(e) => set('attendance', e.target.value)}
                placeholder="18000"
              />
              {errors.attendance && <span className="field__error">{errors.attendance}</span>}
            </label>
          </div>

          {!showLookup && (
            <button
              type="button"
              className="btn btn--quiet btn--small dialog__lookup-toggle"
              onClick={() => setShowLookup(true)}
            >
              Can’t remember the date? Look it up
            </button>
          )}
          {showLookup && (
            <div className="dialog__lookup">
              <LookupPanel
                lookup={lookup}
                initial={{ artist: draft.artist, city: draft.city, venue: draft.venue }}
                onUse={applyCandidate}
                onCancel={() => setShowLookup(false)}
              />
            </div>
          )}

          <fieldset className="dialog__soldout">
            <legend className="label">Did it sell out?</legend>
            <div className="dialog__choices">
              {[
                { value: true, text: 'Sold out' },
                { value: false, text: 'Not sold out' },
                { value: null, text: 'Don’t know' },
              ].map((choice) => (
                <label key={String(choice.value)} className="checkline">
                  <input
                    type="radio"
                    name="soldOut"
                    checked={draft.soldOut === choice.value}
                    onChange={() => set('soldOut', choice.value)}
                  />
                  {choice.text}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <span className="label">Ticket stub photo</span>
            <div className="dialog__image">
              {imageUrl ? (
                <>
                  <img src={imageUrl} alt="Your ticket stub" />
                  <button type="button" className="btn btn--quiet btn--small" onClick={removeImage}>
                    Remove
                  </button>
                </>
              ) : (
                <label className="dialog__upload">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void pickImage(e.target.files?.[0])}
                  />
                  <span className="label">Add a photo of your stub</span>
                </label>
              )}
            </div>
          </div>

          <label className="field">
            <span className="label">Setlist — one song per line</span>
            <textarea
              value={draft.setlist}
              onChange={(e) => set('setlist', e.target.value)}
              placeholder={'Without You Without Them\n$20\nEmily I’m Sorry'}
            />
            {draft.setlist.trim() && (
              <span className="label">{formatNumber(parseSetlist(draft.setlist).length)} songs</span>
            )}
          </label>
        </div>

        <footer className="dialog__foot">
          {editing && (
            <button
              type="button"
              className="btn btn--danger"
              onClick={async () => {
                await onDelete(concert.id);
                onClose();
              }}
            >
              Delete
            </button>
          )}
          <div className="dialog__foot-right">
            <button type="button" className="btn btn--quiet" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--go">
              {editing ? 'Save changes' : 'Add to archive'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
