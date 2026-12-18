import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, PlayCircle, Gavel, BadgeCheck, XCircle, SkipForward, Undo2, Search, Users, ExternalLink, AlertCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDerived, useCountdown, dispatch } from '../store/hooks.js';
import { ConfirmDialog, StatusChip, report } from '../components/ui.jsx';
import PlayerCard from '../components/PlayerCard.jsx';
import ActivityList from '../components/ActivityList.jsx';
import { TeamLogo, TimerRing } from '../components/Bits.jsx';
import { money, POSITION_LABEL } from '../lib/format.js';
import { MAX_TIMER_SECONDS, MIN_TIMER_SECONDS, PHASE, STATUS, bidBlocker, currentBidAmount, highestBid, minNextBid } from '../engine/auctionEngine.js';

const INCREMENTS = [500, 1000, 2500, 5000];
const PHASE_LABEL = {
  [PHASE.WAITING]: ['Waiting for next player', 'bg-white/[0.06] text-muted'],
  [PHASE.READY]: ['Ready to start', 'bg-royal/15 text-[#7DB0FF]'],
  [PHASE.BIDDING]: ['Bidding live', 'bg-gold/15 text-gold'],
  [PHASE.SOLD]: ['Sold', 'bg-sold/15 text-sold'],
  [PHASE.UNSOLD]: ['Unsold', 'bg-unsold/15 text-unsold'],
};

/* ------------------------------ player pool ------------------------------ */

function PlayerPool({ players, live }) {
  const [q, setQ] = useState('');
  const canPick = live.phase === PHASE.WAITING || live.phase === PHASE.READY;
  const order = { [STATUS.IN_AUCTION]: 0, [STATUS.AVAILABLE]: 1, [STATUS.UNSOLD]: 2, [STATUS.SOLD]: 3 };
  const rows = useMemo(
    () => players.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => order[a.status] - order[b.status]),
    [players, q], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const open = players.filter((p) => p.status === STATUS.AVAILABLE).length;

  return (
    <div className="sticky top-0 shrink-0 self-start py-8">
    <div className="panel flex h-[calc(100vh-4rem)] w-[19.5rem] flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Player pool</h3>
        <span className="text-xs font-medium text-muted">{open} available</span>
      </div>
      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !py-2 !pl-9 !text-[13px]" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="-mx-1 flex-1 space-y-1.5 overflow-y-auto px-1">
        {rows.map((p) => {
          const selectable = canPick && (p.status === STATUS.AVAILABLE || p.status === STATUS.UNSOLD);
          const current = p.id === live.playerId && live.phase !== PHASE.WAITING;
          return (
            <button
              key={p.id}
              disabled={!selectable}
              onClick={() => report(dispatch({ type: 'select_player', playerId: p.id }))}
              className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${current ? 'bg-gold/10 ring-1 ring-gold/40' : selectable ? 'hover:bg-white/[0.06]' : 'opacity-45'} disabled:cursor-default`}
            >
              <img src={p.photo} alt="" className="h-11 w-11 rounded-lg object-cover object-top ring-1 ring-white/10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                <span className="text-[11px] font-medium text-muted">{p.position} · {money(p.basePrice)}</span>
              </span>
              <StatusChip status={p.status} />
            </button>
          );
        })}
        {rows.length === 0 && <p className="py-6 text-center text-sm text-muted">No players found.</p>}
      </div>
    </div>
    </div>
  );
}

/* ------------------------------ bid entry ------------------------------ */

function BidPanel({ state, stats, live, player }) {
  const [amount, setAmount] = useState('');
  const [teamId, setTeamId] = useState(null);
  const input = useRef();
  const bidding = live.phase === PHASE.BIDDING;
  const top = highestBid(live);
  const base = top ? top.amount : player.basePrice;
  const min = minNextBid(state);
  const n = Number(amount) || 0;
  const leadingId = top?.teamId;

  useEffect(() => { setAmount(''); setTeamId(null); }, [live.playerId]);
  useEffect(() => { if (bidding) input.current?.focus(); }, [bidding]);

  const teamNote = (t) => (leadingId === t.id ? 'Leading' : bidBlocker(state, t.id, n || null));
  const selected = state.teams.find((t) => t.id === teamId);
  const problem = !n ? null : n < min ? `Minimum bid is ${money(min)}` : selected ? (leadingId === selected.id ? `${selected.name} already leads` : bidBlocker(state, selected.id, n)) : null;

  const submit = () => {
    if (report(dispatch({ type: 'add_bid', teamId, amount: n }))) { setAmount(''); setTeamId(null); input.current?.focus(); }
  };

  return (
    <div className={`panel p-5 transition ${bidding ? '' : 'pointer-events-none opacity-50'}`}>
      <div className="grid grid-cols-[17rem_1fr] gap-6">
        <div>
          <div className="label mb-2">Bid amount</div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-gold">₹</span>
            <input
              ref={input} inputMode="numeric" className="input !py-3.5 !pl-9 !text-2xl !font-bold" placeholder={String(min)}
              value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {!top && <button className="btn-ghost !px-2.5 !py-1.5 !text-xs" onClick={() => setAmount(String(player.basePrice))}>Base</button>}
            {INCREMENTS.map((inc) => (
              <button key={inc} className="btn-ghost !px-2.5 !py-1.5 !text-xs" onClick={() => setAmount(String(base + inc))}>+{inc.toLocaleString('en-IN')}</button>
            ))}
          </div>
          <p className={`mt-3 min-h-[2.25rem] text-xs font-normal leading-snug ${problem ? 'text-unsold' : 'text-muted'}`}>
            {problem ?? `Next valid bid: ${money(min)} or more`}
          </p>
          <button className="btn-gold mt-1 w-full !py-3.5 !text-base" disabled={!bidding || !n || !teamId} onClick={submit}><Gavel size={18} /> Add Bid</button>
        </div>

        <div>
          <div className="label mb-2">Bidding team</div>
          <div className="grid grid-cols-3 gap-2.5">
            {state.teams.map((t) => {
              const s = stats[t.id];
              const note = teamNote(t);
              const blocked = !!note && note !== 'Leading';
              const on = teamId === t.id;
              return (
                <button
                  key={t.id} disabled={blocked || leadingId === t.id} onClick={() => setTeamId(t.id)} title={note ?? ''}
                  className={`relative flex items-center gap-3 rounded-xl border p-3 text-left transition ${leadingId === t.id ? 'border-gold/60 bg-gold/[0.06]' : on ? 'border-gold bg-gold/10 shadow-glow' : 'border-white/[0.07] bg-card hover:border-white/20'} ${blocked ? 'opacity-40' : ''}`}
                >
                  <TeamLogo team={t} className="h-10 w-10" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{t.short}</span>
                    <span className="block truncate text-[11px] font-bold text-gold">{money(s.remaining)}</span>
                    <span className="block text-[10.5px] font-medium text-muted">{s.count}/{s.maxSquad} players</span>
                  </span>
                  {note === 'Leading' && <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-gold px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-bg">Leading</span>}
                  {blocked && <AlertCircle size={14} className="absolute right-2 top-2 text-unsold" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ page ------------------------------ */

export default function LiveAuction() {
  const { state, stats, player, live } = useDerived();
  const cd = useCountdown(live.timer);
  const [confirmSold, setConfirmSold] = useState(false);
  const [confirmUnsold, setConfirmUnsold] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(20);

  const top = highestBid(live);
  const leader = top ? state.teams.find((t) => t.id === top.teamId) : null;
  const phase = live.phase;
  const [phaseLabel, phaseCls] = PHASE_LABEL[phase];
  const sold = phase === PHASE.SOLD ? player : null;
  const soldTeam = sold ? state.teams.find((t) => t.id === sold.soldTo) : null;
  const firstAvailable = state.players.find((p) => p.status === STATUS.AVAILABLE);

  const act = (type, msg) => () => report(dispatch({ type }), msg);
  const startAuction = () => report(dispatch({ type: 'start_auction', durationSeconds: Number(timerSeconds) }));
  const unsold = () => (top ? setConfirmUnsold(true) : report(dispatch({ type: 'mark_unsold' })));

  const afterStats = leader ? stats[leader.id] : null;

  return (
    <div className="-my-8 -mr-9 flex gap-6">
      <PlayerPool players={state.players} live={live} />

      <div className="min-w-0 flex-1 space-y-4 py-8 pr-9">
        {/* top strip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-[28px] font-bold leading-none tracking-tight">Live Auction</h1>
            {live.lot > 0 && <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-muted">Auction #{String(live.lot).padStart(2, '0')}</span>}
            <span className={`chip ${phaseCls}`}>{phase === PHASE.BIDDING && <span className="live-dot h-1.5 w-1.5 rounded-full bg-gold" />}{phaseLabel}</span>
          </div>
          <a className="btn-ghost !py-2 !text-xs" href="/display" target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open big screen</a>
        </div>

        {/* stage */}
        <div className="panel relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -left-10 -top-24 h-72 w-72 rounded-full bg-royal/[0.08] blur-3xl" />
          <AnimatePresence mode="wait">
            {!player ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative flex h-72 flex-col items-center justify-center text-center">
                <Users size={30} className="mb-3 text-gold" />
                <h2 className="text-xl font-semibold">No player on the block</h2>
                <p className="mt-1 max-w-sm text-sm text-muted">Pick a player from the pool on the left{phase === PHASE.WAITING ? ', or let the next available one step up.' : '.'}</p>
                <button className="btn-gold mt-5" disabled={!firstAvailable} onClick={() => report(dispatch({ type: 'select_player', playerId: firstAvailable.id }))}>
                  <PlayCircle size={17} /> Select next available
                </button>
              </motion.div>
            ) : (
              <motion.div key={player.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="relative flex gap-8">
                <div className="w-52 shrink-0"><PlayerCard player={player} /></div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs font-medium uppercase tracking-[0.2em] text-gold">{POSITION_LABEL[player.position]}</div>
                      <h2 className="mt-1.5 truncate text-4xl font-semibold leading-none tracking-tight">{player.name}</h2>
                      <div className="mt-2.5 text-sm font-medium text-muted">Base price <b className="font-bold text-white">{money(player.basePrice)}</b></div>
                    </div>
                    {phase === PHASE.BIDDING && <TimerRing seconds={cd.seconds} fraction={cd.fraction} active={cd.running} size="6.5rem" />}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-4 pt-6">
                    <div className="rounded-2xl bg-bg/60 p-5">
                      <div className="label">Current highest bid</div>
                      <motion.div key={currentBidAmount(live)} initial={{ scale: 0.9, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="mt-2 text-5xl font-bold leading-none tracking-tight text-gold">
                        {top ? money(top.amount) : '—'}
                      </motion.div>
                      <div className="mt-2 text-xs font-medium text-muted">{live.bids.length} bid{live.bids.length === 1 ? '' : 's'}{cd.expired && phase === PHASE.BIDDING && <span className="ml-2 font-medium text-unsold">· TIME UP</span>}{live.timer.status === 'paused' && <span className="ml-2 font-medium text-royal">· PAUSED</span>}</div>
                    </div>
                    <div className="rounded-2xl bg-bg/60 p-5">
                      <div className="label">Leading team</div>
                      <div className="mt-3 flex items-center gap-3.5">
                        {leader ? <><TeamLogo team={leader} className="h-14 w-14" /><div className="min-w-0"><div className="line-clamp-2 text-xl font-semibold leading-tight">{leader.name}</div><div className="text-xs font-medium text-muted">{money(stats[leader.id].remaining)} left · {stats[leader.id].count}/{stats[leader.id].maxSquad} players</div></div></> : <span className="text-2xl font-medium text-muted">—</span>}
                      </div>
                    </div>
                  </div>

                  {(phase === PHASE.SOLD || phase === PHASE.UNSOLD) && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`mt-4 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-normal ${phase === PHASE.SOLD ? 'bg-sold/12 text-sold' : 'bg-unsold/12 text-unsold'}`}>
                      {phase === PHASE.SOLD ? <><BadgeCheck size={18} /> Sold to {soldTeam?.name} for {money(sold?.soldPrice)}. Budget and squad updated.</> : <><XCircle size={18} /> Marked unsold – no money deducted.</>}
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* controls */}
        <div className="panel grid grid-cols-12 gap-2.5 p-4">
          <label className="col-span-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 text-xs font-medium text-muted">
            Timer (sec)
            <input
              className="input !w-20 !px-2 !py-2 text-center"
              type="number"
              min={MIN_TIMER_SECONDS}
              max={MAX_TIMER_SECONDS}
              step="1"
              value={timerSeconds}
              disabled={phase !== PHASE.READY}
              onChange={(e) => setTimerSeconds(e.target.value)}
              aria-label="Auction timer duration in seconds"
            />
          </label>
          <button className="btn-blue col-span-3 !px-3" disabled={phase !== PHASE.READY || !Number.isInteger(Number(timerSeconds)) || Number(timerSeconds) < MIN_TIMER_SECONDS || Number(timerSeconds) > MAX_TIMER_SECONDS} onClick={startAuction}><Play size={16} /> Start Auction</button>
          <button className="btn-ghost col-span-2 !px-3" disabled={!(phase === PHASE.BIDDING && live.timer.status === 'running')} onClick={act('pause_timer')}><Pause size={16} /> Pause</button>
          <button className="btn-ghost col-span-2 !px-3" disabled={!(phase === PHASE.BIDDING && live.timer.status === 'paused')} onClick={act('resume_timer')}><PlayCircle size={16} /> Resume</button>
          <button className="btn-ghost col-span-2 !px-3" disabled={state.auction.undoStack.length === 0} onClick={act('undo', 'Last action undone')}><Undo2 size={16} /> Undo</button>
          <button className="btn-sold col-span-4 !py-3" disabled={!(phase === PHASE.BIDDING && top)} onClick={() => setConfirmSold(true)}><BadgeCheck size={17} /> Mark SOLD</button>
          <button className="btn-unsold col-span-4 !py-3" disabled={!(phase === PHASE.READY || phase === PHASE.BIDDING)} onClick={unsold}><XCircle size={17} /> Mark UNSOLD</button>
          <button className="btn-gold col-span-4 !py-3" disabled={!(phase === PHASE.SOLD || phase === PHASE.UNSOLD)} onClick={act('next_player')}><SkipForward size={17} /> Next Player</button>
        </div>

        {player && phase !== PHASE.SOLD && phase !== PHASE.UNSOLD && <BidPanel state={state} stats={stats} live={live} player={player} />}

        <div className="grid grid-cols-2 gap-4">
          <div className="panel p-5">
            <h3 className="mb-1 text-sm font-semibold">This player's bids</h3>
            {live.bids.length === 0 ? <p className="py-6 text-center text-sm text-muted">No bids yet.</p> : (
              <ul className="divide-y divide-white/[0.05]">
                {[...live.bids].reverse().map((b, i) => {
                  const t = state.teams.find((x) => x.id === b.teamId);
                  return (
                    <li key={b.ts + b.teamId} className="flex items-center gap-3 py-2.5">
                      <TeamLogo team={t} className="h-7 w-7" />
                      <span className="flex-1 text-sm font-semibold">{t?.name}</span>
                      <span className={`text-sm font-bold ${i === 0 ? 'text-gold' : 'text-muted'}`}>{money(b.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="panel p-5">
            <h3 className="mb-1 text-sm font-semibold">Auction history</h3>
            <ActivityList history={state.auction.history} limit={7} />
          </div>
        </div>
      </div>

      {/* confirm winning team (workflow step 8) */}
      <ConfirmDialog
        open={confirmSold && !!leader} tone="sold" title="Confirm sale" confirmLabel="Confirm SOLD"
        onClose={() => setConfirmSold(false)}
        onConfirm={() => { setConfirmSold(false); report(dispatch({ type: 'mark_sold' })); }}
      >
        {leader && player && (
          <div className="rounded-2xl bg-bg/60 p-5 text-center">
            <TeamLogo team={leader} className="mx-auto h-16 w-16" />
            <div className="mt-3 text-xs font-medium uppercase tracking-wider text-muted">Winning team</div>
            <div className="text-2xl font-semibold">{leader.name}</div>
            <div className="mt-3 text-sm text-muted">{player.name} for</div>
            <div className="text-4xl font-bold text-gold">{money(top.amount)}</div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left text-xs font-medium text-muted">
              <div className="rounded-lg bg-white/[0.04] p-2.5">Budget after<div className="mt-0.5 text-sm font-bold text-white">{money(afterStats.remaining - top.amount)}</div></div>
              <div className="rounded-lg bg-white/[0.04] p-2.5">Squad after<div className="mt-0.5 text-sm font-bold text-white">{afterStats.count + 1}/{afterStats.maxSquad}</div></div>
            </div>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmUnsold} tone="danger" title="Mark UNSOLD?" confirmLabel="Mark UNSOLD"
        body={`${player?.name ?? 'This player'} has ${live.bids.length} bid${live.bids.length === 1 ? '' : 's'}. Marking unsold discards them and deducts nothing. You can undo this.`}
        onClose={() => setConfirmUnsold(false)}
        onConfirm={() => { setConfirmUnsold(false); report(dispatch({ type: 'mark_unsold' })); }}
      />
    </div>
  );
}
