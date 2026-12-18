import { useEffect, useState } from 'react';
import { LayoutDashboard, Shield, Users, Gavel, MonitorPlay, RotateCcw, Radio, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import Dashboard from './Dashboard.jsx';
import Teams from './Teams.jsx';
import Players from './Players.jsx';
import LiveAuction from './LiveAuction.jsx';
import BigScreenAdmin from './BigScreenAdmin.jsx';
import { ConfirmDialog, report } from '../components/ui.jsx';
import { dispatch, useDisplayPresence } from '../store/hooks.js';
import { store } from '../store/store.js';
import { go } from '../lib/nav.js';

export const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, Page: Dashboard },
  { id: 'teams', label: 'Teams', icon: Shield, Page: Teams },
  { id: 'players', label: 'Players', icon: Users, Page: Players },
  { id: 'live', label: 'Live Auction', icon: Gavel, Page: LiveAuction },
  { id: 'screen', label: 'Big Screen', icon: MonitorPlay, Page: BigScreenAdmin },
];

const readHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '');
  return NAV.some((n) => n.id === id) ? id : 'dashboard';
};

export default function AdminLayout() {
  const [page, setPage] = useState(readHash());
  const [resetOpen, setResetOpen] = useState(false);
  const [resetMode, setResetMode] = useState('auction');
  const [storageError, setStorageError] = useState(null);
  const displayOnline = useDisplayPresence();

  useEffect(() => {
    const on = () => setPage(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => store.onStorageError(setStorageError), []);

  const Active = NAV.find((n) => n.id === page).Page;

  const doReset = () => {
    if (report(dispatch({ type: 'reset', mode: resetMode }), 'Reset complete')) setResetOpen(false);
  };

  return (
    <div className="flex min-h-screen">
      {/* ------------------------------ sidebar ------------------------------ */}
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.06] bg-black/25 px-4 py-6 backdrop-blur-sm">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gold text-bg shadow-[0_8px_22px_-8px_rgba(214,169,79,0.8)]">
            <Shield size={22} strokeWidth={2.6} />
          </div>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-tight">Challenge Premier</div>
            <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-gold">League · Auction</div>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5">
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = id === page;
            return (
              <button
                key={id}
                onClick={() => go(id)}
                className={`relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium transition ${active ? 'font-semibold text-gold' : 'text-muted hover:bg-white/[0.04] hover:text-white'}`}
              >
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-gold/[0.11] ring-1 ring-gold/25" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <Icon size={18} className="relative" />
                <span className="relative">{label}</span>
                {id === 'live' && <span className="live-dot relative ml-auto h-2 w-2 rounded-full bg-gold" />}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-xl bg-bg/60 px-3.5 py-3 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <Radio size={14} className={displayOnline ? 'text-sold' : 'text-muted'} />
              {displayOnline ? 'Display connected' : 'No display tab open'}
            </div>
            <p className="mt-1 leading-relaxed text-muted">Syncs between tabs on this computer only.</p>
          </div>
          <button className="btn-ghost w-full !justify-start" onClick={() => { setResetMode('auction'); setResetOpen(true); }}>
            <RotateCcw size={16} /> Reset auction
          </button>
        </div>
      </aside>

      {/* ------------------------------ content ------------------------------ */}
      <main className="min-w-0 flex-1 px-9 py-8">
        {storageError && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-unsold/40 bg-unsold/10 px-4 py-3 text-sm font-normal text-[#ffb4b4]">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {storageError}
          </div>
        )}
        <motion.div key={page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
          <Active />
        </motion.div>
      </main>

      {/* ------------------------------ reset ------------------------------ */}
      <ConfirmDialog
        open={resetOpen}
        title="Reset auction?"
        confirmLabel="Yes, reset"
        tone="danger"
        onConfirm={doReset}
        onClose={() => setResetOpen(false)}
      >
        <div className="space-y-2.5">
          {[
            ['auction', 'Reset auction only', 'All players return to Available, budgets are restored and history is cleared. Teams and players are kept.'],
            ['players', 'Remove all players', 'Deletes every player (sample and imported) and resets the auction. Teams are kept – handy before importing your real CSV.'],
            ['sample', 'Restore sample data', 'Replaces everything with the six sample teams and twelve sample players.'],
          ].map(([id, title, text]) => (
            <label key={id} className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition ${resetMode === id ? 'border-unsold/60 bg-unsold/10' : 'border-white/10 hover:bg-white/[0.04]'}`}>
              <input type="radio" name="reset" className="mt-1 accent-[#E34B4B]" checked={resetMode === id} onChange={() => setResetMode(id)} />
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">{text}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-4 text-xs font-medium text-unsold">This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
