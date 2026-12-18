import { Gavel, BadgeCheck, XCircle, Undo2, Play, Radio, ArrowRight } from 'lucide-react';
import { money, timeLabel } from '../lib/format.js';

const META = {
  LIVE: { icon: Radio, tone: 'text-gold', text: (h) => <><b className="font-semibold">{h.playerName}</b> put on the block</> },
  START: { icon: Play, tone: 'text-royal', text: (h) => <>Bidding opened for <b className="font-semibold">{h.playerName}</b></> },
  BID: { icon: Gavel, tone: 'text-gold', text: (h) => <><b className="font-semibold">{h.teamName}</b> bid <b className="font-bold">{money(h.amount)}</b> for {h.playerName}</> },
  SOLD: { icon: BadgeCheck, tone: 'text-sold', text: (h) => <><b className="font-semibold">{h.playerName}</b> sold to <b className="font-semibold">{h.teamName}</b> for <b className="font-bold">{money(h.amount)}</b></> },
  UNSOLD: { icon: XCircle, tone: 'text-unsold', text: (h) => <><b className="font-semibold">{h.playerName}</b> went unsold</> },
  NEXT: { icon: ArrowRight, tone: 'text-muted', text: () => <>Moved to next player</> },
  UNDO: {
    icon: Undo2,
    tone: 'text-muted',
    text: (h) => <>Undid {h.undoneType?.toLowerCase()}{h.playerName ? <> · {h.playerName}</> : null}{h.teamName ? <> · {h.teamName}</> : null}</>,
  },
};

export default function ActivityList({ history, limit = 8, empty = 'No auction activity yet.' }) {
  const rows = [...history].reverse().slice(0, limit);
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-white/[0.05]">
      {rows.map((h) => {
        const m = META[h.type] ?? META.NEXT;
        const Icon = m.icon;
        return (
          <li key={h.id} className={`flex items-center gap-3 py-2.5 text-sm ${h.undone ? 'opacity-45' : ''}`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.04] ${m.tone}`}><Icon size={15} /></span>
            <span className={`min-w-0 flex-1 leading-snug text-white/90 ${h.undone ? 'line-through' : ''}`}>{m.text(h)}</span>
            <span className="shrink-0 text-xs font-medium text-muted">{timeLabel(h.ts)}</span>
          </li>
        );
      })}
    </ul>
  );
}
