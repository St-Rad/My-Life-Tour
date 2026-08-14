import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.js';
import {
  IndexedDbImageStore,
  LocalStorageConcertStore,
} from './platform/web/storage.js';
import './ui/theme.css';

/**
 * The composition root: the only place that picks platform adapters.
 *
 * A Capacitor or native build swaps these two constructions for SQLite- or
 * filesystem-backed ones. Nothing in `core` or `ui` changes.
 */
const store = new LocalStorageConcertStore();
const images = new IndexedDbImageStore();

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element.');

createRoot(container).render(
  <StrictMode>
    <App store={store} images={images} />
  </StrictMode>,
);
