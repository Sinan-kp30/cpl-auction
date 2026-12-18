import { normalizePosition } from './format.js';

/** Minimal RFC-4180-ish parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

const HEADER_ALIASES = {
  name: ['name', 'player', 'player name', 'playername'],
  position: ['position', 'pos', 'playing position'],
  basePrice: ['base price', 'baseprice', 'base_price', 'base', 'price'],
  photo: ['photo', 'photo url', 'image', 'image url', 'photograph'],
};

const findCol = (headers, key) =>
  headers.findIndex((h) => HEADER_ALIASES[key].includes(h.trim().toLowerCase()));

/**
 * Returns { rows: [{ line, name, position, basePrice, photo, error }], fatal }.
 * A header row is expected; columns: name, position, base price, [photo URL].
 */
export function parsePlayersCsv(text) {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], fatal: 'The file needs a header row and at least one player.' };
  const headers = table[0];
  const col = { name: findCol(headers, 'name'), position: findCol(headers, 'position'), basePrice: findCol(headers, 'basePrice'), photo: findCol(headers, 'photo') };
  if (col.name < 0 || col.position < 0 || col.basePrice < 0) {
    return { rows: [], fatal: 'Header must contain: name, position, base price (photo is optional).' };
  }
  const rows = table.slice(1).map((r, i) => {
    const name = (r[col.name] ?? '').trim();
    const position = normalizePosition(r[col.position]);
    const basePrice = Number(String(r[col.basePrice] ?? '').replace(/[₹,\s]/g, ''));
    const photo = col.photo >= 0 ? (r[col.photo] ?? '').trim() : '';
    let error = null;
    if (!name) error = 'Missing name';
    else if (!position) error = 'Position must be GK, DEF, MID or FWD';
    else if (!Number.isFinite(basePrice) || basePrice <= 0) error = 'Base price must be a positive number';
    return { line: i + 2, name, position, basePrice: Math.round(basePrice), photo, error };
  });
  return { rows, fatal: null };
}

export const CSV_TEMPLATE = 'name,position,base price,photo\nArjun Nair,FWD,5000,\nNikhil Joseph,DEF,3500,\n';
