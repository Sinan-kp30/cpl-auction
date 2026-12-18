// /display – the projector / LED view. Read-only: it only listens to the store, never dispatches.
// Everything is sized in rem and the root font-size is tied to the viewport (see useProjectorScale),
// so the layout scales cleanly from a laptop to 4K while keeping its 16:9 proportions.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize, Minimize, Shield } from 'lucide-react';
import { useDerived, useCountdown } from '../store/hooks.js';
import { store } from '../store/store.js';
import PlayerCard from '../components/PlayerCard.jsx';
import { TeamLogo, TimerRing } from '../components/Bits.jsx';
import { money, POSITION_LABEL } from '../lib/format.js';
import { PHASE, STATUS, currentBidAmount, highestBid } from '../engine/auctionEngine.js';

const inIframe = window.self !== window.top;
const pad = (n) => String(n).padStart(2, '0');

/** 1rem = 16px at 1920×1080; shrinks/grows with whichever screen dimension is limiting. */
function useProjectorScale() {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.fontSize;
    root.style.fontSize = 'min(0.8333vw, 1.4815vh)';
    document.body.style.overflow = 'hidden';
    return () => { root.style.fontSize = prev; document.body.style.overflow = ''; };
  }, []);
}

function useFullscreen() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    const onKey = (e) => e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && toggle();
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('fullscreenchange', onChange); window.removeEventListener('keydown', onKey); };
  }, []);
  return [full, toggle];
}

/** Hides the cursor + fullscreen button after 3s without mouse movement. */
function useIdle(ms = 3000) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), ms); };
    wake();
    window.addEventListener('mousemove', wake);
    window.addEventListener('keydown', wake);
    return () => { clearTimeout(t); window.removeEventListener('mousemove', wake); window.removeEventListener('keydown', wake); };
  }, [ms]);
  return idle;
}

/* ------------------------------ pieces ------------------------------ */

function Header({ state, live, idle, full, toggleFull }) {
  const started = state.auction.lotCounter > 0 || live.phase !== PHASE.WAITING;
  return (
    <header className="relative flex h-[5.75rem] shrink-0 items-center justify-between px-[3.5rem]">
      <div className="flex items-center gap-[1.1rem]">
        <div className="grid h-[3.4rem] w-[3.4rem] place-items-center rounded-[0.9rem] bg-gold text-bg"><Shield size={26} strokeWidth={2.6} /></div>
        <div className="leading-none">
          <div className="text-[1.7rem] font-extrabold tracking-[0.06em]">CHALLENGE PREMIER LEAGUE</div>
          <div className="mt-[0.45rem] text-[0.95rem] font-bold uppercase tracking-[0.5em] text-gold">Player Auction</div>
        </div>
      </div>

      <div className={`absolute left-1/2 flex -translate-x-1/2 items-center gap-[0.7rem] rounded-full px-[1.5rem] py-[0.6rem] text-[1.1rem] font-extrabold tracking-[0.25em] ${started ? 'bg-unsold/15 text-[#ff8a8a] ring-1 ring-unsold/40' : 'bg-white/[0.06] text-muted'}`}>
        <span className={`h-[0.7rem] w-[0.7rem] rounded-full ${started ? 'live-dot bg-unsold' : 'bg-muted'}`} />
        {started ? 'AUCTION LIVE' : 'STANDBY'}
      </div>

      <div className="flex items-center gap-[1.5rem]">
        <div className="text-right leading-none">
          <div className="text-[0.85rem] font-bold uppercase tracking-[0.3em] text-muted">Auction</div>
          <div className="mt-[0.35rem] text-[2rem] font-extrabold text-gold">
            {state.auction.lotCounter > 0 ? `#${pad(live.lot || state.auction.lotCounter)}` : '—'}
            <span className="ml-[0.5rem] text-[1.1rem] font-bold text-muted">/ {state.players.length}</span>
          </div>
        </div>
        {!inIframe && (
          <button
            onClick={toggleFull}
            className={`grid h-[3.2rem] w-[3.2rem] place-items-center rounded-[0.9rem] bg-white/[0.06] text-white ring-1 ring-white/10 transition hover:bg-white/15 ${idle ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
            title="Full screen (F)" aria-label="Toggle full screen"
          >
            {full ? <Minimize size={22} /> : <Maximize size={22} />}
          </button>
        )}
      </div>
    </header>
  );
}

function TeamStrip({ state, stats, highlightId, tone }) {
  return (
    <footer className="shrink-0 px-[3.5rem] pb-[2.2rem] pt-[1rem]">
      <div className="grid gap-[1.1rem]" style={{ gridTemplateColumns: `repeat(${Math.max(state.teams.length, 1)}, minmax(0, 1fr))` }}>
        {state.teams.map((t) => {
          const s = stats[t.id];
          const hot = highlightId === t.id;
          const ring = hot ? (tone === 'sold' ? 'ring-2 ring-sold shadow-[0_0_3rem_-0.5rem_rgba(32,199,122,0.6)]' : 'ring-2 ring-gold shadow-glow') : 'ring-1 ring-white/[0.07]';
          return (
            <motion.div key={t.id} animate={{ y: hot ? -8 : 0, scale: hot ? 1.03 : 1 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className={`relative rounded-[1.1rem] bg-card px-[1.1rem] py-[1rem] transition-shadow ${ring}`}>
              <div className="flex items-center gap-[0.9rem]">
                <TeamLogo team={t} className="h-[3.6rem] w-[3.6rem]" />
                <div className="min-w-0">
                  <div className="truncate text-[1.1rem] font-extrabold leading-tight">{t.name}</div>
                  <div className="text-[0.85rem] font-semibold text-muted">{s.count}/{s.maxSquad} players</div>
                </div>
              </div>
              <div className="mt-[0.85rem] flex items-end justify-between">
                <div className="text-[0.7rem] font-bold uppercase tracking-[0.2em] text-muted">Remaining</div>
                <div className="text-[1.55rem] font-extrabold leading-none text-gold">{money(s.remaining)}</div>
              </div>
              {hot && <div className={`absolute -top-[0.7rem] left-1/2 -translate-x-1/2 rounded-full px-[0.8rem] py-[0.15rem] text-[0.7rem] font-extrabold uppercase tracking-[0.2em] ${tone === 'sold' ? 'bg-sold text-[#04210f]' : 'bg-gold text-bg'}`}>{tone === 'sold' ? 'Won' : 'Leading'}</div>}
            </motion.div>
          );
        })}
      </div>
    </footer>
  );
}

function WaitingView({ started }) {
  return (
    <motion.div key="waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center text-center">
      <div className="relative grid h-[17rem] w-[17rem] place-items-center">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute inset-0 rounded-full border border-gold/40" animate={{ scale: [0.6, 1.25], opacity: [0.6, 0] }} transition={{ duration: 3.2, repeat: Infinity, delay: i * 1.05, ease: 'easeOut' }} />
        ))}
        <div className="grid h-[8.5rem] w-[8.5rem] place-items-center rounded-[2rem] bg-gold text-bg shadow-[0_0_4rem_-0.5rem_rgba(214,169,79,0.6)]"><Shield size={72} strokeWidth={2.4} /></div>
      </div>
      <h2 className="mt-[1.5rem] text-[4.2rem] font-extrabold leading-none tracking-tight">{started ? 'Next player coming up' : 'Welcome to the auction'}</h2>
      <p className="mt-[1.2rem] text-[1.5rem] font-semibold text-muted">{started ? 'Please stand by' : 'The auction will begin shortly'}</p>
    </motion.div>
  );
}

const Stamp = ({ children, color, glow, delay = 0 }) => (
  <motion.div
    initial={{ scale: 3, rotate: -14, opacity: 0 }}
    animate={{ scale: 1, rotate: -5, opacity: 1 }}
    transition={{ type: 'spring', stiffness: 260, damping: 16, delay }}
    className="inline-block rounded-[1.5rem] border-[0.5rem] px-[3rem] py-[0.4rem] text-[11rem] font-extrabold leading-none tracking-[0.04em]"
    style={{ color, borderColor: color, boxShadow: `0 0 5rem -1rem ${glow}, inset 0 0 3rem -1.5rem ${glow}` }}
  >
    {children}
  </motion.div>
);

function SoldView({ player, team, stats }) {
  return (
    <motion.div key="sold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative flex flex-1 flex-col items-start justify-center">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="pointer-events-none absolute left-[18rem] top-1/2 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sold" initial={{ scale: 0.3, opacity: 0.8 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ duration: 2.2, delay: 0.25 + i * 0.35, ease: 'easeOut' }} />
      ))}
      <Stamp color="#20C77A" glow="rgba(32,199,122,0.7)">SOLD</Stamp>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5 }} className="mt-[3rem] flex items-center gap-[2.2rem]">
        <TeamLogo team={team} className="h-[8.5rem] w-[8.5rem]" />
        <div>
          <div className="text-[1rem] font-bold uppercase tracking-[0.35em] text-muted">Sold to</div>
          <div className="text-[3.8rem] font-extrabold leading-none">{team?.name}</div>
          <div className="mt-[0.7rem] text-[1.3rem] font-semibold text-muted">{player.name} · {stats?.count}/{stats?.maxSquad} players</div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.75, type: 'spring', stiffness: 200, damping: 16 }} className="mt-[1.6rem]">
        <div className="text-[1rem] font-bold uppercase tracking-[0.35em] text-muted">Final price</div>
        <div className="text-[8rem] font-extrabold leading-none tracking-tight text-gold">{money(player.soldPrice)}</div>
      </motion.div>
    </motion.div>
  );
}

function UnsoldView({ player }) {
  return (
    <motion.div key="unsold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-start justify-center">
      <Stamp color="#E34B4B" glow="rgba(227,75,75,0.6)">UNSOLD</Stamp>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-[3rem]">
        <div className="text-[4.2rem] font-extrabold leading-none">{player.name}</div>
        <div className="mt-[1rem] text-[1.6rem] font-semibold text-muted">No team secured {player.name.split(' ')[0]} this round</div>
      </motion.div>
    </motion.div>
  );
}

function BidView({ player, live, state, stats, cd }) {
  const top = highestBid(live);
  const leader = top ? state.teams.find((t) => t.id === top.teamId) : null;
  const bidding = live.phase === PHASE.BIDDING;
  return (
    <motion.div key="bid" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="flex min-w-0 flex-1 flex-col justify-center">
      <div className="flex items-start justify-between gap-[2rem]">
        <div className="min-w-0">
          <div className="text-[1.3rem] font-extrabold uppercase tracking-[0.4em] text-gold">{POSITION_LABEL[player.position]}</div>
          <h1 className="mt-[0.9rem] line-clamp-2 text-[6.2rem] font-extrabold leading-[0.98] tracking-tight">{player.name}</h1>
          <div className="mt-[1.4rem] flex items-baseline gap-[1rem]">
            <span className="text-[1rem] font-bold uppercase tracking-[0.3em] text-muted">Base price</span>
            <span className="text-[2.4rem] font-extrabold">{money(player.basePrice)}</span>
          </div>
        </div>
        {bidding && <TimerRing seconds={cd.seconds} fraction={cd.fraction} active={cd.running} size="11rem" stroke={6} />}
      </div>

      <div className="my-[2rem] h-[0.2rem] w-full bg-gradient-to-r from-gold via-gold/40 to-transparent" />

      {bidding ? (
        <div className="flex items-end justify-between gap-[2rem]">
          <div>
            <div className="text-[1.05rem] font-bold uppercase tracking-[0.35em] text-muted">{top ? 'Current bid' : 'Opening bid'}</div>
            <div className="relative h-[10.5rem] overflow-visible">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={top?.amount ?? 'open'}
                  initial={{ scale: 1.22, y: -14, opacity: 0, filter: 'brightness(2)' }}
                  animate={{ scale: 1, y: 0, opacity: 1, filter: 'brightness(1)' }}
                  exit={{ opacity: 0, y: 26 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                  className={`absolute left-0 top-0 whitespace-nowrap text-[10rem] font-extrabold leading-[1.05] tracking-tight ${top ? 'text-gold' : 'text-white/25'}`}
                >
                  {money(top?.amount ?? player.basePrice)}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <div className="min-w-[19rem] pb-[0.8rem]">
            <div className="text-[1.05rem] font-bold uppercase tracking-[0.35em] text-muted">Leading</div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={leader?.id ?? 'none'} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="mt-[0.7rem] flex items-center gap-[1.2rem]">
                {leader ? <><TeamLogo team={leader} className="h-[6.5rem] w-[6.5rem]" /><div className="text-[2.6rem] font-extrabold leading-[1.05]">{leader.name}</div></> : <div className="text-[2.2rem] font-bold text-muted">Awaiting bids…</div>}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      ) : (
        <div>
          <div className="text-[1.05rem] font-bold uppercase tracking-[0.35em] text-muted">Starting at</div>
          <div className="text-[10rem] font-extrabold leading-[1.05] tracking-tight text-gold">{money(player.basePrice)}</div>
          <div className="mt-[0.8rem] inline-flex items-center gap-[0.8rem] rounded-full bg-royal/15 px-[1.4rem] py-[0.6rem] text-[1.2rem] font-bold tracking-[0.2em] text-[#7DB0FF]"><span className="live-dot h-[0.6rem] w-[0.6rem] rounded-full bg-royal" /> BIDDING OPENS SHORTLY</div>
        </div>
      )}
    </motion.div>
  );
}

/* ------------------------------ screen ------------------------------ */

export default function DisplayScreen() {
  useProjectorScale();
  const { state, stats, player, live } = useDerived();
  const cd = useCountdown(live.timer);
  const idle = useIdle();
  const [full, toggleFull] = useFullscreen();

  // heartbeat so the admin can show "Display connected" (the admin's own preview iframe stays silent)
  useEffect(() => {
    if (inIframe) return undefined;
    const beat = () => store.adapter.announce('display');
    beat();
    const id = setInterval(beat, 2000);
    return () => clearInterval(id);
  }, []);

  const phase = live.phase;
  const soldTeam = player?.soldTo ? state.teams.find((t) => t.id === player.soldTo) : null;
  const top = highestBid(live);
  const highlight = phase === PHASE.BIDDING ? top?.teamId : phase === PHASE.SOLD ? player?.soldTo : null;
  const view = !player || phase === PHASE.WAITING ? 'waiting' : phase;

  return (
    <div className={`relative flex h-screen w-screen flex-col overflow-hidden bg-bg ${idle ? 'cursor-none' : ''}`}>
      {/* quiet broadcast backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-[10%] -top-[30%] h-[80%] w-[60%] rounded-full bg-royal/[0.07] blur-[7rem]" />
        <div className="absolute -bottom-[40%] right-[-10%] h-[80%] w-[60%] rounded-full bg-gold/[0.06] blur-[8rem]" />
      </div>

      <Header state={state} live={live} idle={idle} full={full} toggleFull={toggleFull} />
      <div className="mx-[3.5rem] h-px bg-white/[0.07]" />

      <main className="relative flex min-h-0 flex-1 items-center px-[3.5rem]">
        <AnimatePresence mode="wait">
          {view === 'waiting' ? (
            <div key="w" className="h-full w-full"><AnimatePresence mode="wait"><WaitingView started={state.auction.lotCounter > 0} /></AnimatePresence></div>
          ) : (
            <motion.div key="stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full w-full items-center gap-[5rem]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={player.id}
                  initial={{ opacity: 0, y: 40, scale: 0.92, rotateY: -25 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotateY: 0 }}
                  exit={{ opacity: 0, y: -30, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 20 }}
                  className="relative w-[29rem] shrink-0"
                  style={{ perspective: 1200 }}
                >
                  <PlayerCard player={player} dim={player.status === STATUS.UNSOLD} />
                </motion.div>
              </AnimatePresence>
              <AnimatePresence mode="wait">
                {phase === PHASE.SOLD ? <SoldView player={player} team={soldTeam} stats={soldTeam && stats[soldTeam.id]} />
                  : phase === PHASE.UNSOLD ? <UnsoldView player={player} />
                  : <BidView player={player} live={live} state={state} stats={stats} cd={cd} />}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <TeamStrip state={state} stats={stats} highlightId={highlight} tone={phase === PHASE.SOLD ? 'sold' : 'bid'} />
    </div>
  );
}
