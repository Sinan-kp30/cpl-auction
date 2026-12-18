// Small formatting + id helpers. No React in here so the engine can import it in Node tests.

const inr = new Intl.NumberFormat('en-IN');

/** 5000 -> "₹5,000" (Indian digit grouping: ₹1,00,000) */
export const money = (n) => `₹${inr.format(Math.round(Number(n) || 0))}`;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const POSITIONS = ['GK', 'DEF', 'MID', 'FWD'];

export const POSITION_LABEL = {
  GK: 'Goalkeeper',
  DEF: 'Defender',
  MID: 'Midfielder',
  FWD: 'Forward',
};

/** Accepts "gk", "Goalkeeper", "striker"… and returns GK/DEF/MID/FWD or null. */
export function normalizePosition(raw) {
  const v = String(raw ?? '').trim().toLowerCase();
  if (!v) return null;
  if (['gk', 'goalkeeper', 'keeper', 'goalie'].includes(v)) return 'GK';
  if (['def', 'df', 'defender', 'defence', 'defense', 'cb', 'lb', 'rb'].includes(v)) return 'DEF';
  if (['mid', 'mf', 'midfielder', 'midfield', 'cm', 'cdm', 'cam'].includes(v)) return 'MID';
  if (['fwd', 'fw', 'forward', 'striker', 'st', 'winger', 'attacker'].includes(v)) return 'FWD';
  return null;
}

export const shortCode = (name) => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TBD';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
};

export const timeLabel = (ts) =>
  new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
