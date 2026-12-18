import { Shield } from 'lucide-react';
import { TIMER_MS } from '../engine/auctionEngine.js';

export const TeamLogo = ({ team, className = 'h-10 w-10' }) =>
  team?.logo ? <img src={team.logo} alt={team.name} className={`${className} shrink-0 object-contain`} draggable={false} /> : <Shield className={className} />;

/** Circular countdown. `size` is a CSS length so it scales on the projector. */
export function TimerRing({ seconds, fraction, active, size = '7rem', stroke = 7, label = true }) {
  const r = 45;
  const c = 2 * Math.PI * r;
  const urgent = active && seconds <= 5;
  const color = urgent ? '#E34B4B' : '#D6A94F';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, fraction)))}
          style={{ transition: 'stroke 0.2s linear, stroke-dashoffset 0.12s linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-extrabold leading-none ${urgent ? 'live-dot text-unsold' : 'text-white'}`} style={{ fontSize: `calc(${size} * 0.38)` }}>{seconds}</span>
        {label && <span className="mt-[2%] font-bold uppercase tracking-[0.2em] text-muted" style={{ fontSize: `calc(${size} * 0.1)` }}>sec</span>}
      </div>
    </div>
  );
}

export const idleFraction = TIMER_MS / TIMER_MS;
