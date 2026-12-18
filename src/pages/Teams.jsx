import { useRef, useState } from 'react';
import { Plus, Pencil, Eye, Upload, Trash2, Info } from 'lucide-react';
import { useDerived, dispatch } from '../store/hooks.js';
import { Modal, Field, PageHeader, SampleTag, EmptyState, report, toast } from '../components/ui.jsx';
import { TeamLogo } from '../components/Bits.jsx';
import { money, shortCode } from '../lib/format.js';
import { logoFromFile } from '../lib/image.js';
import { makeLogo, teamColor } from '../lib/avatar.js';

const blank = (n) => ({ name: '', short: '', budget: 30000, maxSquad: 3, logo: '', color: teamColor(n) });

function TeamForm({ team, count, onClose }) {
  const [f, setF] = useState(team ?? blank(count));
  const [customLogo, setCustomLogo] = useState(!!team?.logo && !team.logo.startsWith('data:image/svg'));
  const file = useRef();
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const short = (f.short || shortCode(f.name)).toUpperCase();
  const preview = customLogo ? f.logo : makeLogo(short, f.color);

  const pick = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    try { setF((s) => ({ ...s, logo: '' })); const url = await logoFromFile(picked); setF((s) => ({ ...s, logo: url })); setCustomLogo(true); }
    catch (err) { toast(err.message); }
  };

  const save = () => {
    const ok = report(dispatch({ type: 'save_team', team: { ...f, short, logo: customLogo ? f.logo : '' } }), team ? 'Team updated' : 'Team added');
    if (ok) onClose();
  };
  const remove = () => report(dispatch({ type: 'delete_team', teamId: team.id }), 'Team deleted') && onClose();

  return (
    <Modal
      open onClose={onClose} title={team ? 'Edit team' : 'Add team'}
      subtitle="Budget and squad limit are set per team."
      footer={
        <>
          {team && <button className="btn-unsold mr-auto" onClick={remove}><Trash2 size={15} /> Delete</button>}
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-gold" onClick={save}>{team ? 'Save changes' : 'Add team'}</button>
        </>
      }
    >
      <div className="flex gap-5">
        <div className="w-32 shrink-0 text-center">
          <div className="grid h-32 w-32 place-items-center rounded-2xl bg-bg/60 ring-1 ring-white/10">
            <TeamLogo team={{ logo: preview, name: f.name }} className="h-24 w-24" />
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          <button className="btn-ghost mt-3 w-full !py-2 !text-xs" onClick={() => file.current.click()}><Upload size={14} /> Upload logo</button>
          {customLogo && <button className="mt-1.5 text-xs font-semibold text-muted hover:text-white" onClick={() => { setCustomLogo(false); setF((s) => ({ ...s, logo: '' })); }}>Use generated crest</button>}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-4">
          <div className="col-span-2"><Field label="Team name"><input className="input" value={f.name} onChange={set('name')} placeholder="e.g. Riverside FC" autoFocus /></Field></div>
          <Field label="Short code" hint="Up to 4 letters"><input className="input uppercase" maxLength={4} value={f.short} onChange={set('short')} placeholder={shortCode(f.name)} /></Field>
          <Field label="Max squad size"><input className="input" type="number" min={1} value={f.maxSquad} onChange={set('maxSquad')} /></Field>
          <div className="col-span-2"><Field label="Budget (₹)"><input className="input" type="number" min={0} step={500} value={f.budget} onChange={set('budget')} /></Field></div>
        </div>
      </div>
    </Modal>
  );
}

function SquadModal({ team, stats, onClose }) {
  return (
    <Modal open onClose={onClose} title={`${team.name} · Squad`} subtitle={`${stats.count} of ${stats.maxSquad} players · ${money(stats.spent)} spent · ${money(stats.remaining)} remaining`}>
      {stats.squad.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No players purchased yet.</p>
      ) : (
        <ul className="divide-y divide-white/[0.05]">
          {stats.squad.map((p) => (
            <li key={p.id} className="flex items-center gap-3.5 py-3">
              <img src={p.photo} alt="" className="h-12 w-12 rounded-xl object-cover object-top ring-1 ring-white/10" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold">{p.name}</div>
                <div className="text-xs font-semibold text-muted">Base {money(p.basePrice)}</div>
              </div>
              <span className="rounded-md bg-gold px-2 py-0.5 text-xs font-extrabold text-bg">{p.position}</span>
              <span className="w-24 text-right font-extrabold text-gold">{money(p.soldPrice)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function Teams() {
  const { state, stats } = useDerived();
  const [editing, setEditing] = useState(null); // team | 'new'
  const [viewing, setViewing] = useState(null);
  const hasSample = state.teams.some((t) => t.sample);

  return (
    <>
      <PageHeader title="Teams" subtitle="Budgets and squad limits are customised independently for each team.">
        <button className="btn-gold" onClick={() => setEditing('new')}><Plus size={16} /> Add team</button>
      </PageHeader>

      {hasSample && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-muted">
          <Info size={16} className="shrink-0 text-gold" /> Teams marked <SampleTag /> are sample data – edit them freely (budget, squad size, name, logo).
        </div>
      )}

      {state.teams.length === 0 ? (
        <EmptyState title="No teams yet">Add your first team to get started.</EmptyState>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {state.teams.map((t) => {
            const s = stats[t.id];
            return (
              <div key={t.id} className="panel-card p-5">
                <div className="flex items-start gap-4">
                  <TeamLogo team={t} className="h-16 w-16" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-lg font-extrabold">{t.name}</h3>
                      {t.sample && <SampleTag />}
                    </div>
                    <div className="mt-0.5 text-xs font-bold uppercase tracking-[0.18em] text-gold">{t.short}</div>
                  </div>
                  <button className="btn-icon" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil size={16} /></button>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[['Budget', money(s.budget), 'text-white'], ['Spent', money(s.spent), 'text-royal'], ['Remaining', money(s.remaining), 'text-gold']].map(([l, v, c]) => (
                    <div key={l} className="rounded-xl bg-bg/50 px-3 py-2.5">
                      <div className="label !text-[9.5px]">{l}</div>
                      <div className={`mt-1 truncate text-[15px] font-extrabold ${c}`}>{v}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: Math.min(s.maxSquad, 12) }, (_, i) => (
                      <span key={i} className={`h-2.5 w-6 rounded-full ${i < s.count ? 'bg-gold' : 'bg-white/10'}`} />
                    ))}
                    <span className="ml-1.5 text-xs font-bold text-muted">{s.count}/{s.maxSquad}</span>
                  </div>
                  <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setViewing(t.id)}><Eye size={14} /> Squad</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && <TeamForm key={editing.id ?? 'new'} team={editing === 'new' ? null : editing} count={state.teams.length} onClose={() => setEditing(null)} />}
      {viewing && state.teams.find((t) => t.id === viewing) && (
        <SquadModal team={state.teams.find((t) => t.id === viewing)} stats={stats[viewing]} onClose={() => setViewing(null)} />
      )}
    </>
  );
}
