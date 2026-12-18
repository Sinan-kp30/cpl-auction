import { useMemo, useRef, useState } from 'react';
import { Plus, Search, Upload, FileSpreadsheet, Pencil, Trash2, Camera, Users, Info, Download } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDerived, dispatch } from '../store/hooks.js';
import { Modal, Field, PageHeader, StatusChip, SampleTag, EmptyState, ConfirmDialog, report, toast } from '../components/ui.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import { TeamLogo } from '../components/Bits.jsx';
import { POSITIONS, POSITION_LABEL, money } from '../lib/format.js';
import { photoFromFile } from '../lib/image.js';
import { parsePlayersCsv, CSV_TEMPLATE } from '../lib/csv.js';
import { STATUS } from '../engine/auctionEngine.js';

/* ------------------------------ add / edit ------------------------------ */

function PlayerForm({ player, onClose }) {
  const [f, setF] = useState(player ?? { name: '', position: 'FWD', basePrice: 2000, photo: '' });
  const file = useRef();
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const pick = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    try { const photo = await photoFromFile(picked); setF((s) => ({ ...s, photo })); } catch (err) { toast(err.message); }
  };
  const save = () => report(dispatch({ type: 'save_player', player: f }), player ? 'Player updated' : 'Player added') && onClose();

  const preview = { ...f, name: f.name || 'Player name', basePrice: Number(f.basePrice) || 0, photo: f.photo || 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#202020"/></svg>') };

  return (
    <Modal
      open onClose={onClose} width="max-w-2xl"
      title={player ? 'Edit player' : 'Add player'} subtitle="All fields are required."
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-gold" onClick={save}>{player ? 'Save changes' : 'Add player'}</button></>}
    >
      <div className="flex gap-6">
        <div className="w-52 shrink-0">
          <PlayerCard player={preview} />
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          <button className="btn-ghost mt-4 w-full !py-2 !text-xs" onClick={() => file.current.click()}><Camera size={14} /> {f.photo ? 'Change photo' : 'Upload photo'}</button>
          <p className="mt-2 text-center text-[11px] leading-snug text-muted">Portrait photo works best; PNG with a transparent background looks sharpest.</p>
        </div>
        <div className="flex-1 space-y-4">
          <Field label="Player name"><input className="input" value={f.name} onChange={set('name')} placeholder="e.g. Arjun Nair" autoFocus /></Field>
          <Field label="Playing position">
            <div className="grid grid-cols-4 gap-2">
              {POSITIONS.map((p) => (
                <button key={p} type="button" onClick={() => setF((s) => ({ ...s, position: p }))}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition ${f.position === p ? 'border-gold bg-gold text-bg' : 'border-white/10 text-muted hover:bg-white/[0.05] hover:text-white'}`}>{p}</button>
              ))}
            </div>
            <span className="mt-1.5 block text-xs text-muted">{POSITION_LABEL[f.position]}</span>
          </Field>
          <Field label="Base price (₹)"><input className="input" type="number" min={1} step={100} value={f.basePrice} onChange={set('basePrice')} /></Field>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------ CSV import ------------------------------ */

function ImportModal({ onClose }) {
  const [parsed, setParsed] = useState(null);
  const [fileName, setFileName] = useState('');
  const file = useRef();
  const valid = parsed?.rows.filter((r) => !r.error).length ?? 0;
  const bad = parsed ? parsed.rows.length - valid : 0;

  const read = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    setParsed(parsePlayersCsv(await f.text()));
  };
  const template = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' }));
    a.download = 'players-template.csv';
    a.click();
  };
  const run = () => report(dispatch({ type: 'import_players', rows: parsed.rows }), `${valid} players imported`) && onClose();

  return (
    <Modal
      open onClose={onClose} width="max-w-2xl" title="Import players from CSV"
      subtitle="Columns: name, position (GK/DEF/MID/FWD), base price, photo URL (optional)."
      footer={<><button className="btn-ghost mr-auto" onClick={template}><Download size={15} /> Template</button><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={!valid} onClick={run}>Import {valid || ''} players</button></>}
    >
      <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={read} />
      <button onClick={() => file.current.click()} className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 py-8 text-sm transition hover:border-gold/60 hover:bg-gold/[0.04]">
        <FileSpreadsheet className="text-gold" />
        <span className="font-semibold">{fileName || 'Choose a CSV file'}</span>
        <span className="text-xs text-muted">Imported players get a generated placeholder photo unless a photo URL is supplied – edit any player to upload a real one.</span>
      </button>

      {parsed?.fatal && <p className="mt-4 rounded-xl bg-unsold/10 px-4 py-3 text-sm font-normal text-[#ffb4b4]">{parsed.fatal}</p>}
      {parsed && !parsed.fatal && (
        <div className="mt-5">
          <div className="mb-2 flex gap-4 text-xs font-medium"><span className="text-sold">{valid} ready</span>{bad > 0 && <span className="text-unsold">{bad} with errors (will be skipped)</span>}</div>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-card text-[11px] uppercase tracking-wider text-muted">
                <tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Pos</th><th className="px-3 py-2">Base</th><th className="px-3 py-2" /></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {parsed.rows.map((r) => (
                  <tr key={r.line} className={r.error ? 'bg-unsold/[0.06]' : ''}>
                    <td className="px-3 py-2 text-muted">{r.line}</td><td className="px-3 py-2 font-medium">{r.name || '—'}</td>
                    <td className="px-3 py-2">{r.position ?? '—'}</td><td className="px-3 py-2">{r.basePrice ? money(r.basePrice) : '—'}</td>
                    <td className="px-3 py-2 text-xs font-medium text-unsold">{r.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------ page ------------------------------ */

export default function Players() {
  const { state } = useDerived();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [editing, setEditing] = useState(null); // player | 'new'
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const teamOf = (id) => state.teams.find((t) => t.id === id);
  const list = useMemo(
    () => state.players.filter((p) =>
      (pos === 'ALL' || p.position === pos) &&
      (status === 'ALL' || p.status === status) &&
      p.name.toLowerCase().includes(q.trim().toLowerCase())),
    [state.players, q, pos, status],
  );
  const hasSample = state.players.some((p) => p.sample);

  return (
    <>
      <PageHeader title={`Players (${state.players.length})`} subtitle="Register players and manage the auction pool.">
        <button className="btn-ghost" onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</button>
        <button className="btn-gold" onClick={() => setEditing('new')}><Plus size={16} /> Add player</button>
      </PageHeader>

      {hasSample && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-muted">
          <Info size={16} className="shrink-0 text-gold" /> Players marked <SampleTag /> are sample data – edit or delete them, or use <b className="font-semibold text-white">Reset auction → Remove all players</b> before importing your own list.
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-10" placeholder="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1.5 rounded-xl bg-surface p-1">
          {['ALL', ...POSITIONS].map((p) => (
            <button key={p} onClick={() => setPos(p)} className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${pos === p ? 'bg-gold text-bg' : 'text-muted hover:text-white'}`}>{p === 'ALL' ? 'All' : p}</button>
          ))}
        </div>
        <select className="input !w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All statuses</option>
          {Object.values(STATUS).map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={Users} title={state.players.length ? 'No players match your filters' : 'No players registered'}>
          {state.players.length ? 'Try a different search or position.' : 'Add a player or import a CSV list.'}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-x-5 gap-y-8">
          {list.map((p, i) => {
            const t = p.soldTo ? teamOf(p.soldTo) : null;
            return (
              <motion.div key={p.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }} className="group relative">
                <PlayerCard player={p} dim={p.status === STATUS.UNSOLD} />
                <div className="absolute right-1 top-1 z-10 flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button className="grid h-8 w-8 place-items-center rounded-lg bg-bg/90 text-white ring-1 ring-white/15 hover:text-gold" onClick={() => setEditing(p)} aria-label="Edit"><Pencil size={14} /></button>
                  <button className="grid h-8 w-8 place-items-center rounded-lg bg-bg/90 text-white ring-1 ring-white/15 hover:text-unsold" onClick={() => setDeleting(p)} aria-label="Delete"><Trash2 size={14} /></button>
                </div>
                <div className="mt-3 flex flex-col items-center gap-1.5">
                  <StatusChip status={p.status} />
                  {t && <div className="flex items-center gap-1.5 text-xs font-medium text-muted"><TeamLogo team={t} className="h-4 w-4" /> {t.short} · <span className="font-bold text-sold">{money(p.soldPrice)}</span></div>}
                  {p.sample && <SampleTag />}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {editing && <PlayerForm key={editing.id ?? 'new'} player={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {importing && <ImportModal onClose={() => setImporting(false)} />}
      <ConfirmDialog
        open={!!deleting} tone="danger" title={`Delete ${deleting?.name}?`} confirmLabel="Delete player"
        body={deleting?.status === STATUS.SOLD ? `${deleting.name} was sold for ${money(deleting.soldPrice)}. Deleting removes them from the squad and returns that money to the team's budget.` : 'This removes the player from the auction pool.'}
        onClose={() => setDeleting(null)}
        onConfirm={() => { report(dispatch({ type: 'delete_player', playerId: deleting.id }), 'Player deleted'); setDeleting(null); }}
      />
    </>
  );
}
