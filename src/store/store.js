// Singleton store: holds state, runs the engine, persists + broadcasts only the slices that changed.
// React reads it through useSyncExternalStore (see hooks.js).

import { createLocalAdapter, SLICES } from '../data/storage.js';
import { initialState, reduce } from '../engine/auctionEngine.js';

export function createStore(adapter) {
  let state = adapter.load() ?? initialState();
  const listeners = new Set();
  const errorListeners = new Set();
  const emit = () => listeners.forEach((l) => l());

  // seed storage on first run so the display tab can load the same sample data
  if (!adapter.load()) SLICES.forEach((s) => adapter.save(s, state[s]));

  // changes made in another tab (e.g. the admin) arrive here
  adapter.subscribe((slice, value) => {
    state = { ...state, [slice]: value };
    emit();
  });

  function persist(prev, next) {
    let failed = false;
    for (const s of SLICES) if (prev[s] !== next[s] && !adapter.save(s, next[s])) failed = true;
    if (failed) errorListeners.forEach((l) => l('Browser storage is full – use smaller photos or remove some players. Changes still show on the display but may not survive a refresh.'));
  }

  return {
    getState: () => state,
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    onStorageError(l) { errorListeners.add(l); return () => errorListeners.delete(l); },

    /** Returns { ok, error }. The UI shows `error` as a toast. */
    dispatch(action) {
      const result = reduce(state, action, Date.now());
      if (result.error) return { ok: false, error: result.error };
      const prev = state;
      state = result.state;
      persist(prev, state);
      emit();
      return { ok: true, error: null };
    },
    adapter,
  };
}

export const store = createStore(createLocalAdapter());
