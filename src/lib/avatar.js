// Generated placeholder artwork (data-URI SVG) so sample players/teams always have visuals.
// These are replaced as soon as a real photo / logo is uploaded.

const svgUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const SKINS = ['#E0AC84', '#C98E64', '#A8704C', '#8A5A3C', '#D9A27A', '#B87E56'];
const KITS = [
  ['#3B82F6', '#93C5FD'],
  ['#2563EB', '#EAF1FF'],
  ['#E34B4B', '#FFFFFF'],
  ['#20C77A', '#0B2B1D'],
  ['#8B5CF6', '#F3EEFF'],
  ['#F97316', '#FFF1E6'],
];

const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Football-style bust in a kit colour, deterministic per player name. */
export function makeAvatar(name = '', position = 'MID') {
  const h = hash(name + position);
  const skin = SKINS[h % SKINS.length];
  const [kit, trim] = KITS[(h >>> 3) % KITS.length];
  const hair = ['#1B1410', '#2B1B12', '#3A2A1C'][(h >>> 5) % 3];
  const initials = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 380">
<defs><radialGradient id="g" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#2A3B5C"/><stop offset="1" stop-color="#0E1626"/></radialGradient></defs>
<rect width="300" height="380" fill="url(#g)"/>
<path d="M30 380c0-70 50-105 120-105s120 35 120 105z" fill="${kit}"/>
<path d="M118 275l32 38 32-38" fill="none" stroke="${trim}" stroke-width="9" stroke-linejoin="round"/>
<rect x="132" y="215" width="36" height="52" rx="14" fill="${skin}"/>
<ellipse cx="150" cy="168" rx="58" ry="66" fill="${skin}"/>
<path d="M92 160c-4-52 30-78 62-78 36 0 62 26 56 78-12-26-30-38-58-38s-48 12-60 38z" fill="${hair}"/>
<circle cx="128" cy="172" r="5" fill="#1B1410"/><circle cx="172" cy="172" r="5" fill="#1B1410"/>
<path d="M134 202q16 12 32 0" fill="none" stroke="#1B1410" stroke-width="5" stroke-linecap="round"/>
<text x="150" y="362" text-anchor="middle" font-family="Arial" font-weight="700" font-size="30" fill="${trim}" opacity=".9">${initials}</text>
</svg>`);
}

const LOGO_COLORS = ['#3B82F6', '#2563EB', '#E34B4B', '#20C77A', '#8B5CF6', '#F97316', '#14B8A6', '#EC4899'];
export const teamColor = (i) => LOGO_COLORS[i % LOGO_COLORS.length];

/** Shield crest with team initials, used until a logo is uploaded. */
export function makeLogo(code = 'TBD', color = '#3B82F6') {
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140">
<path d="M60 4 112 22v50c0 32-22 54-52 64C30 126 8 104 8 72V22z" fill="${color}"/>
<path d="M60 12 104 27v45c0 27-18 46-44 55C34 118 16 99 16 72V27z" fill="#0B1220"/>
<text x="60" y="84" text-anchor="middle" font-family="Arial Black,Arial" font-weight="700" font-size="${code.length > 2 ? 36 : 44}" fill="${color}">${code}</text>
</svg>`);
}
