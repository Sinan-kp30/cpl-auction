import { Users, BadgeCheck, XCircle, Wallet, Gavel, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDerived } from '../store/hooks.js';
import { PageHeader, SampleTag } from '../components/ui.jsx';
import { TeamLogo } from '../components/Bits.jsx';
import ActivityList from '../components/ActivityList.jsx';
import { money } from '../lib/format.js';
import { go } from '../lib/nav.js';
import { PHASE } from '../engine/auctionEngine.js';

function Stat({ icon: Icon, label, value, tone = 'text-gold', i }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
      className="panel-card p-5"
    >
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl bg-white/[0.05] ${tone}`}><Icon size={17} /></span>
      </div>
      <div className="mt-4 text-[34px] font-extrabold leading-none tracking-tight">{value}</div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { state, stats, totals, live } = useDerived();
  const inProgress = live.phase !== PHASE.WAITING;
  const hasSample = state.teams.some((t) => t.sample) || state.players.some((p) => p.sample);
  const spent = state.teams.reduce((s, t) => s + stats[t.id].spent, 0);
  const pct = totals.total ? Math.round(((totals.sold + totals.unsold) / totals.total) * 100) : 0;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Auction overview at a glance">
        {hasSample && <SampleTag />}
      </PageHeader>

      <div className="grid grid-cols-4 gap-4">
        <Stat i={0} icon={Users} label="Total Players" value={totals.total} />
        <Stat i={1} icon={BadgeCheck} label="Players Sold" value={totals.sold} tone="text-sold" />
        <Stat i={2} icon={XCircle} label="Players Unsold" value={totals.unsold} tone="text-unsold" />
        <Stat i={3} icon={Wallet} label="Total Remaining Budget" value={money(totals.remainingBudget)} tone="text-royal" />
      </div>

      <div className="mt-4 grid grid-cols-[1fr_22rem] gap-4">
        {/* quick start */}
        <div className="panel relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-gold/[0.07] blur-3xl" />
          <div className="relative flex items-center justify-between gap-6">
            <div>
              <div className="label text-gold">Auction control</div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{inProgress ? 'Auction in progress' : 'Ready when you are'}</h2>
              <p className="mt-1.5 max-w-md text-sm text-muted">
                {inProgress ? 'A player is on the block. Jump back into the live console.' : `${totals.pending} players waiting. Open the console, pick a player and start bidding.`}
              </p>
            </div>
            <button className="btn-gold shrink-0 !px-6 !py-3.5 !text-base" onClick={() => go('live')}>
              <Gavel size={18} /> {inProgress ? 'Open Live Auction' : 'Start Auction'} <ArrowRight size={16} />
            </button>
          </div>
          <div className="relative mt-6">
            <div className="mb-2 flex justify-between text-xs font-bold text-muted">
              <span>{totals.sold + totals.unsold} of {totals.total} players auctioned</span>
              <span>{money(spent)} spent</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div className="h-full rounded-full bg-gold" initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
            </div>
          </div>
        </div>

        {/* recent activity */}
        <div className="panel row-span-2 p-5">
          <h3 className="mb-1 text-sm font-extrabold">Recent auction activity</h3>
          <ActivityList history={state.auction.history} limit={9} />
        </div>

        {/* teams */}
        <div>
          <h3 className="mb-3 text-sm font-extrabold">Teams</h3>
          <div className="grid grid-cols-3 gap-4">
            {state.teams.map((t) => {
              const s = stats[t.id];
              const used = s.budget ? (s.spent / s.budget) * 100 : 0;
              return (
                <div key={t.id} className="panel-card p-4">
                  <div className="flex items-center gap-3">
                    <TeamLogo team={t} className="h-11 w-11" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold">{t.name}</div>
                      <div className="text-xs font-semibold text-muted">{s.count}/{s.maxSquad} players</div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <div className="label">Remaining</div>
                      <div className="mt-0.5 text-lg font-extrabold text-gold">{money(s.remaining)}</div>
                    </div>
                    <div className="text-right text-xs font-semibold text-muted">of {money(s.budget)}</div>
                  </div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                    <div className="h-full rounded-full bg-royal transition-all" style={{ width: `${Math.min(100, used)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
