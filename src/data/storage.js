// Storage adapter: LocalStorage persistence + BroadcastChannel sync between tabs.
//
// ⚠ Scope: this only synchronises tabs of the SAME browser on the SAME computer.
//   It does not sync across devices. To support remote displays later, write another adapter
//   with the same interface (e.g. Supabase Realtime) and pass it to createStore() in store/store.js:
//
//     adapter = {
//       load()                      -> { teams, players, auction } | null
//       save(slice, value)          -> boolean (false = failed, e.g. quota)
//       subscribe(cb(slice, value)) -> unsubscribe     // called for changes made by OTHER tabs
//       clear()                     -> void
//       announce(role) / onPresence(cb) -> optional "is a display tab open?" heartbeat
//     }

const PREFIX = 'cpl.auction.v1.';
const CHANNEL = 'cpl-auction-sync';
export const SLICES = ['teams', 'players', 'auction'];

const clientId = Math.random().toString(36).slice(2);
let counter = 0;
const nextVersion = () => Date.now() * 1000 + (counter++ % 1000); // monotonic enough across tabs

export function createLocalAdapter() {
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
  const applied = {}; // slice -> last applied version, so the same update is never applied twice
  const subscribers = new Set();
  const presenceSubscribers = new Set();

  const read = (slice) => {
    try {
      const raw = localStorage.getItem(PREFIX + slice);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const deliver = (slice, v, data) => {
    if (!SLICES.includes(slice) || v <= (applied[slice] ?? 0)) return;
    applied[slice] = v;
    subscribers.forEach((cb) => cb(slice, data));
  };

  if (channel) {
    channel.onmessage = (e) => {
      const m = e.data;
      if (!m || m.from === clientId) return;
      if (m.kind === 'slice') deliver(m.slice, m.v, m.data);
      if (m.kind === 'presence') presenceSubscribers.forEach((cb) => cb(m));
    };
  }

  // Fallback / safety net: the browser's own `storage` event fires in other tabs on every write.
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith(PREFIX) || !e.newValue) return;
    try {
      const { v, data } = JSON.parse(e.newValue);
      deliver(e.key.slice(PREFIX.length), v, data);
    } catch { /* ignore malformed */ }
  });

  return {
    load() {
      const out = {};
      for (const slice of SLICES) {
        const rec = read(slice);
        if (!rec) return null; // incomplete -> caller seeds sample data
        out[slice] = rec.data;
        applied[slice] = rec.v;
      }
      return out;
    },

    save(slice, data) {
      const v = nextVersion();
      applied[slice] = v;
      let stored = true;
      try {
        localStorage.setItem(PREFIX + slice, JSON.stringify({ v, data }));
      } catch {
        stored = false; // quota exceeded: still broadcast so the display stays live
      }
      channel?.postMessage({ kind: 'slice', from: clientId, slice, v, data });
      return stored;
    },

    subscribe(cb) {
      subscribers.add(cb);
      return () => subscribers.delete(cb);
    },

    clear() {
      SLICES.forEach((s) => localStorage.removeItem(PREFIX + s));
    },

    /** Heartbeat so the admin can show "display connected". */
    announce(role) {
      channel?.postMessage({ kind: 'presence', from: clientId, role, ts: Date.now() });
    },
    onPresence(cb) {
      presenceSubscribers.add(cb);
      return () => presenceSubscribers.delete(cb);
    },
    supportsBroadcast: !!channel,
  };
}
