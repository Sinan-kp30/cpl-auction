import { money } from '../lib/format.js';

/**
 * The one player card used everywhere (players grid, live auction, big screen).
 * It fills its parent's width and scales all text with it (container-query units in index.css).
 */
export default function PlayerCard({ player, className = '', dim = false }) {
  const position = String(player.position || 'MID').toUpperCase();
  const category = ['GK', 'DEF', 'MID', 'FWD'].includes(position) ? position : 'MID';
  return (
    <div className={`pc pc-${category.toLowerCase()} ${dim ? 'opacity-60 saturate-50' : ''} ${className}`}>
      <div className="pc-rim" />
      <div className="pc-body">
        <div className="pc-photo"><img src={player.photo} alt={player.name} draggable={false} /></div>
        <span className="pc-pos">{player.position}</span>
        <div className="pc-info">
          <div className="pc-name" title={player.name}>{player.name}</div>
          <div className="pc-line" />
          <div className="pc-price-label">Base price</div>
          <div className="pc-price">{money(player.basePrice)}</div>
        </div>
        <div className="pc-mark">CPL</div>
      </div>
    </div>
  );
}
