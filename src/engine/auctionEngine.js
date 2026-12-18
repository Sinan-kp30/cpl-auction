// Pure auction engine: (state, action) -> { state, error }.
// No React, no browser APIs – every business rule lives here so it can be tested in Node.
//
// State shape
//   teams    [{ id, name, short, logo, color, budget, maxSquad, sample }]
//   players  [{ id, name, photo, position, basePrice, status, soldTo, soldPrice, sample }]
//   auction  { live, lotCounter, history[], undoStack[] }
//
// Spend, remaining budget and squads are DERIVED from players (status Sold + soldTo + soldPrice),
// so budgets and squads can never drift apart.

import { sampleTeams, samplePlayers } from '../data/sample.js';
import { makeAvatar, makeLogo, teamColor } from '../lib/avatar.js';
import { money, uid, shortCode, POSITIONS } from '../lib/format.js';

export const TIMER_MS = 20000;
export const MIN_TIMER_SECONDS = 1;
export const MAX_TIMER_SECONDS = 300;
export const UNDO_LIMIT = 100;

export const STATUS = { AVAILABLE: 'Available', IN_AUCTION: 'In Auction', SOLD: 'Sold', UNSOLD: 'Unsold' };
export const PHASE = { WAITING: 'waiting', READY: 'ready', BIDDING: 'bidding', SOLD: 'sold', UNSOLD: 'unsold' };

/* ------------------------------------------------------------------ */
/* Initial state                                                       */
/* ------------------------------------------------------------------ */

const idleTimer = () => ({ status: 'idle', endsAt: null, remainingMs: TIMER_MS, durationMs: TIMER_MS });

export const emptyLive = () => ({
  phase: PHASE.WAITING,
  playerId: null,
  prevStatus: null,
  lot: 0,
  bids: [],
  timer: idleTimer(),
});

export const emptyAuction = () => ({ live: emptyLive(), lotCounter: 0, history: [], undoStack: [] });

export const initialState = () => ({ teams: sampleTeams(), players: samplePlayers(), auction: emptyAuction() });

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

export const playerById = (state, id) => state.players.find((p) => p.id === id) ?? null;
export const teamById = (state, id) => state.teams.find((t) => t.id === id) ?? null;

export function teamStats(state, teamId) {
  const team = teamById(state, teamId);
  const squad = state.players.filter((p) => p.status === STATUS.SOLD && p.soldTo === teamId);
  const spent = squad.reduce((sum, p) => sum + (p.soldPrice || 0), 0);
  const budget = team?.budget ?? 0;
  const maxSquad = team?.maxSquad ?? 0;
  return { squad, count: squad.length, spent, budget, remaining: budget - spent, maxSquad, slotsLeft: maxSquad - squad.length };
}

export const highestBid = (live) => live.bids[live.bids.length - 1] ?? null;
export const currentBidAmount = (live) => highestBid(live)?.amount ?? 0;
export const currentPlayer = (state) => (state.auction.live.playerId ? playerById(state, state.auction.live.playerId) : null);

/** Smallest legal next bid: base price for the first bid, otherwise strictly above the highest. */
export const minNextBid = (state) => {
  const p = currentPlayer(state);
  if (!p) return 0;
  const hi = currentBidAmount(state.auction.live);
  return hi === 0 ? p.basePrice : hi + 1;
};

/** Why a team cannot take `amount` right now (null = eligible). */
export function bidBlocker(state, teamId, amount) {
  const team = teamById(state, teamId);
  if (!team) return 'Unknown team';
  const stats = teamStats(state, teamId);
  if (stats.slotsLeft <= 0) return `${team.name} has a full squad (${stats.maxSquad}/${stats.maxSquad})`;
  if (amount != null && amount > stats.remaining) return `${team.name} only has ${money(stats.remaining)} left`;
  if (stats.remaining <= 0) return `${team.name} has no budget left`;
  return null;
}

export function summary(state) {
  const total = state.players.length;
  const sold = state.players.filter((p) => p.status === STATUS.SOLD).length;
  const unsold = state.players.filter((p) => p.status === STATUS.UNSOLD).length;
  const remainingBudget = state.teams.reduce((s, t) => s + teamStats(state, t.id).remaining, 0);
  return { total, sold, unsold, remainingBudget, pending: total - sold - unsold };
}

/** Milliseconds left on a timer at moment `now`. */
export const timerRemaining = (timer, now = Date.now()) =>
  timer.status === 'running' ? Math.max(0, timer.endsAt - now) : timer.remainingMs;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const fail = (state, error) => ({ state, error });
const ok = (state) => ({ state, error: null });

const log = (auction, entry, now) => ({
  ...auction,
  history: [...auction.history, { id: uid(), ts: now, ...entry }],
});

/** Lightweight snapshot: only the fields an auction action can change (no photos). */
function snapshot(state, now, historyId) {
  return {
    ts: now,
    historyId,
    live: state.auction.live,
    lotCounter: state.auction.lotCounter,
    players: state.players.map((p) => [p.id, p.status, p.soldTo ?? null, p.soldPrice ?? null]),
  };
}

/** Applies `mutate` and records an undo point + history line in one step. */
function commitAction(state, now, entry, mutate) {
  const historyId = uid();
  const snap = snapshot(state, now, historyId);
  const next = mutate(state);
  const undoStack = [...next.auction.undoStack, snap].slice(-UNDO_LIMIT);
  const history = [...next.auction.history, { id: historyId, ts: now, ...entry }];
  return { ...next, auction: { ...next.auction, undoStack, history } };
}

const setPlayer = (players, id, patch) => players.map((p) => (p.id === id ? { ...p, ...patch } : p));

/* ------------------------------------------------------------------ */
/* Reducer                                                             */
/* ------------------------------------------------------------------ */

export function reduce(state, action, now = Date.now()) {
  const { auction } = state;
  const { live } = auction;

  switch (action.type) {
    /* ---------------------------- auction flow ---------------------------- */

    case 'select_player': {
      if (live.phase === PHASE.BIDDING) return fail(state, 'Finish the current player first (Mark SOLD or UNSOLD).');
      if (live.phase === PHASE.SOLD || live.phase === PHASE.UNSOLD) return fail(state, 'Press Next Player before selecting another.');
      const player = playerById(state, action.playerId);
      if (!player) return fail(state, 'Player not found.');
      if (player.status === STATUS.SOLD) return fail(state, `${player.name} has already been sold.`);
      if (player.status === STATUS.IN_AUCTION && player.id !== live.playerId) return fail(state, `${player.name} is already in auction.`);
      if (live.phase === PHASE.READY && live.playerId === player.id) return ok(state);

      const switching = live.phase === PHASE.READY;
      const lot = switching ? live.lot : auction.lotCounter + 1;
      const entry = { type: 'LIVE', playerId: player.id, playerName: player.name, lot };
      return ok(
        commitAction(state, now, entry, (s) => {
          let players = s.players;
          if (switching) players = setPlayer(players, live.playerId, { status: live.prevStatus ?? STATUS.AVAILABLE });
          players = setPlayer(players, player.id, { status: STATUS.IN_AUCTION });
          return {
            ...s,
            players,
            auction: {
              ...s.auction,
              lotCounter: lot,
              live: { phase: PHASE.READY, playerId: player.id, prevStatus: player.status, lot, bids: [], timer: idleTimer() },
            },
          };
        }),
      );
    }

    case 'start_auction': {
      if (live.phase !== PHASE.READY) return fail(state, 'Select an available player first.');
      const durationSeconds = action.durationSeconds ?? TIMER_MS / 1000;
      if (!Number.isInteger(durationSeconds) || durationSeconds < MIN_TIMER_SECONDS || durationSeconds > MAX_TIMER_SECONDS) {
        return fail(state, `Timer duration must be between ${MIN_TIMER_SECONDS} and ${MAX_TIMER_SECONDS} seconds.`);
      }
      const durationMs = durationSeconds * 1000;
      const player = playerById(state, live.playerId);
      return ok(
        commitAction(state, now, { type: 'START', playerId: live.playerId, playerName: player?.name, lot: live.lot }, (s) => ({
          ...s,
          auction: {
            ...s.auction,
            live: { ...s.auction.live, phase: PHASE.BIDDING, timer: { status: 'running', endsAt: now + durationMs, remainingMs: durationMs, durationMs } },
          },
        })),
      );
    }

    case 'pause_timer': {
      if (live.phase !== PHASE.BIDDING || live.timer.status !== 'running') return fail(state, 'The timer is not running.');
      const remainingMs = timerRemaining(live.timer, now);
      return ok({ ...state, auction: { ...auction, live: { ...live, timer: { status: 'paused', endsAt: null, remainingMs } } } });
    }

    case 'resume_timer': {
      if (live.phase !== PHASE.BIDDING || live.timer.status !== 'paused') return fail(state, 'The timer is not paused.');
      const durationMs = live.timer.durationMs ?? TIMER_MS;
      const remainingMs = live.timer.remainingMs > 0 ? live.timer.remainingMs : durationMs;
      return ok({ ...state, auction: { ...auction, live: { ...live, timer: { status: 'running', endsAt: now + remainingMs, remainingMs, durationMs } } } });
    }

    case 'add_bid': {
      if (live.phase !== PHASE.BIDDING) return fail(state, 'Start the auction before adding bids.');
      const amount = Math.round(Number(action.amount));
      if (!Number.isFinite(amount) || amount <= 0) return fail(state, 'Enter a bid amount.');
      const team = teamById(state, action.teamId);
      if (!team) return fail(state, 'Select the bidding team.');
      const player = playerById(state, live.playerId);

      const min = minNextBid(state);
      if (amount < min) {
        return fail(state, live.bids.length === 0 ? `Opening bid must be at least the base price (${money(player.basePrice)}).` : `Bid must be higher than ${money(currentBidAmount(live))}.`);
      }
      if (highestBid(live)?.teamId === team.id) return fail(state, `${team.name} already holds the highest bid.`);
      const blocker = bidBlocker(state, team.id, amount);
      if (blocker) return fail(state, blocker);

      const entry = { type: 'BID', playerId: player.id, playerName: player.name, teamId: team.id, teamName: team.name, amount, lot: live.lot };
      return ok(
        commitAction(state, now, entry, (s) => ({
          ...s,
          auction: {
            ...s.auction,
            live: {
              ...s.auction.live,
              bids: [...s.auction.live.bids, { teamId: team.id, amount, ts: now }],
              // Every bid restarts the selected clock duration (and resumes it if paused).
              timer: { status: 'running', endsAt: now + (live.timer.durationMs ?? TIMER_MS), remainingMs: live.timer.durationMs ?? TIMER_MS, durationMs: live.timer.durationMs ?? TIMER_MS },
            },
          },
        })),
      );
    }

    case 'mark_sold': {
      if (live.phase !== PHASE.BIDDING) return fail(state, 'Only a player on the block can be sold.');
      const top = highestBid(live);
      if (!top) return fail(state, 'No bids yet – add a bid or mark the player UNSOLD.');
      const player = playerById(state, live.playerId);
      if (!player || player.status === STATUS.SOLD) return fail(state, 'This player has already been sold.');
      if (player.status !== STATUS.IN_AUCTION) return fail(state, 'This player is not in auction.');
      const team = teamById(state, top.teamId);
      if (!team) return fail(state, 'Winning team no longer exists.');
      const stats = teamStats(state, team.id);
      if (stats.slotsLeft <= 0) return fail(state, `${team.name} has a full squad.`);
      if (top.amount > stats.remaining) return fail(state, `${team.name} cannot afford ${money(top.amount)} (${money(stats.remaining)} left).`);

      const entry = { type: 'SOLD', playerId: player.id, playerName: player.name, teamId: team.id, teamName: team.name, amount: top.amount, lot: live.lot };
      return ok(
        commitAction(state, now, entry, (s) => ({
          ...s,
          players: setPlayer(s.players, player.id, { status: STATUS.SOLD, soldTo: team.id, soldPrice: top.amount }),
          auction: { ...s.auction, live: { ...s.auction.live, phase: PHASE.SOLD, timer: idleTimer() } },
        })),
      );
    }

    case 'mark_unsold': {
      if (live.phase !== PHASE.READY && live.phase !== PHASE.BIDDING) return fail(state, 'No player is on the block.');
      const player = playerById(state, live.playerId);
      const entry = { type: 'UNSOLD', playerId: player.id, playerName: player.name, lot: live.lot };
      return ok(
        commitAction(state, now, entry, (s) => ({
          ...s,
          // no money moves for unsold players
          players: setPlayer(s.players, player.id, { status: STATUS.UNSOLD, soldTo: null, soldPrice: null }),
          auction: { ...s.auction, live: { ...s.auction.live, phase: PHASE.UNSOLD, timer: idleTimer() } },
        })),
      );
    }

    case 'next_player': {
      if (live.phase !== PHASE.SOLD && live.phase !== PHASE.UNSOLD) return fail(state, 'Finish the current player first.');
      return ok(
        commitAction(state, now, { type: 'NEXT', lot: live.lot }, (s) => ({
          ...s,
          auction: { ...s.auction, live: emptyLive() },
        })),
      );
    }

    case 'undo': {
      const stack = auction.undoStack;
      if (stack.length === 0) return fail(state, 'Nothing to undo.');
      const snap = stack[stack.length - 1];
      const dyn = new Map(snap.players.map(([id, status, soldTo, soldPrice]) => [id, { status, soldTo, soldPrice }]));
      const players = state.players.map((p) => (dyn.has(p.id) ? { ...p, ...dyn.get(p.id) } : p));
      const restored = snap.live;
      // A restored clock never resumes by itself: bidding comes back paused on its selected duration.
      const liveRestored =
        restored.phase === PHASE.BIDDING
          ? { ...restored, timer: { status: 'paused', endsAt: null, remainingMs: restored.timer.durationMs ?? TIMER_MS, durationMs: restored.timer.durationMs ?? TIMER_MS } }
          : { ...restored, timer: idleTimer() };
      const undone = auction.history.find((h) => h.id === snap.historyId);
      const history = auction.history.map((h) => (h.id === snap.historyId ? { ...h, undone: true } : h));
      const next = {
        ...state,
        players,
        auction: {
          ...auction,
          live: liveRestored,
          lotCounter: snap.lotCounter,
          undoStack: stack.slice(0, -1),
          history,
        },
      };
      return ok({
        ...next,
        auction: log(next.auction, { type: 'UNDO', undoneType: undone?.type, playerName: undone?.playerName, teamName: undone?.teamName, amount: undone?.amount }, now),
      });
    }

    case 'reset': {
      // mode: 'auction' (keep teams+players) | 'players' (remove every player) | 'sample' (restore sample data)
      if (action.mode === 'sample') return ok(initialState());
      if (action.mode === 'players') return ok({ ...state, players: [], auction: emptyAuction() });
      return ok({
        ...state,
        players: state.players.map((p) => ({ ...p, status: STATUS.AVAILABLE, soldTo: null, soldPrice: null })),
        auction: emptyAuction(),
      });
    }

    /* ---------------------------- teams ---------------------------- */

    case 'save_team': {
      const t = action.team;
      const name = String(t.name ?? '').trim();
      const budget = Math.round(Number(t.budget));
      const maxSquad = Math.round(Number(t.maxSquad));
      if (!name) return fail(state, 'Team name is required.');
      if (!Number.isFinite(budget) || budget < 0) return fail(state, 'Budget must be zero or more.');
      if (!Number.isInteger(maxSquad) || maxSquad < 1) return fail(state, 'Maximum squad size must be at least 1.');
      const existing = t.id ? teamById(state, t.id) : null;
      if (existing) {
        const stats = teamStats(state, existing.id);
        if (budget < stats.spent) return fail(state, `Budget cannot be below the ${money(stats.spent)} already spent.`);
        if (maxSquad < stats.count) return fail(state, `${existing.name} already has ${stats.count} players – squad limit cannot be lower.`);
      }
      const short = String(t.short || shortCode(name)).trim().toUpperCase().slice(0, 4);
      const color = t.color || existing?.color || teamColor(state.teams.length);
      const saved = {
        id: existing?.id ?? t.id ?? uid(),
        name,
        short,
        color,
        budget,
        maxSquad,
        logo: t.logo || makeLogo(short, color),
        sample: existing ? existing.sample && !!action.keepSample : false,
      };
      const teams = existing ? state.teams.map((x) => (x.id === existing.id ? saved : x)) : [...state.teams, saved];
      return ok({ ...state, teams });
    }

    case 'delete_team': {
      const team = teamById(state, action.teamId);
      if (!team) return fail(state, 'Team not found.');
      if (teamStats(state, team.id).count > 0) return fail(state, `${team.name} has purchased players and cannot be deleted.`);
      if (live.bids.some((b) => b.teamId === team.id)) return fail(state, `${team.name} has a live bid and cannot be deleted.`);
      return ok({ ...state, teams: state.teams.filter((t) => t.id !== team.id) });
    }

    /* ---------------------------- players ---------------------------- */

    case 'save_player': {
      const p = action.player;
      const name = String(p.name ?? '').trim();
      const basePrice = Math.round(Number(p.basePrice));
      if (!name) return fail(state, 'Player name is required.');
      if (!POSITIONS.includes(p.position)) return fail(state, 'Choose a playing position.');
      if (!Number.isFinite(basePrice) || basePrice <= 0) return fail(state, 'Base price must be greater than zero.');
      if (!p.photo) return fail(state, 'Please upload a player photograph.');
      const existing = p.id ? playerById(state, p.id) : null;
      if (existing && existing.status === STATUS.IN_AUCTION) return fail(state, `${existing.name} is on the auction block – finish or undo first.`);
      const saved = existing
        ? { ...existing, name, position: p.position, basePrice, photo: p.photo, sample: false }
        : { id: p.id ?? uid(), name, position: p.position, basePrice, photo: p.photo, status: STATUS.AVAILABLE, soldTo: null, soldPrice: null, sample: false };
      const players = existing ? state.players.map((x) => (x.id === existing.id ? saved : x)) : [...state.players, saved];
      return ok({ ...state, players });
    }

    case 'delete_player': {
      const player = playerById(state, action.playerId);
      if (!player) return fail(state, 'Player not found.');
      if (player.status === STATUS.IN_AUCTION) return fail(state, `${player.name} is on the auction block.`);
      return ok({ ...state, players: state.players.filter((p) => p.id !== player.id) });
    }

    case 'import_players': {
      const rows = (action.rows ?? []).filter((r) => !r.error);
      if (rows.length === 0) return fail(state, 'There are no valid rows to import.');
      const added = rows.map((r) => ({
        id: uid(),
        name: r.name,
        position: r.position,
        basePrice: r.basePrice,
        photo: r.photo || makeAvatar(r.name, r.position),
        status: STATUS.AVAILABLE,
        soldTo: null,
        soldPrice: null,
        sample: false,
      }));
      return ok({ ...state, players: [...state.players, ...added] });
    }

    default:
      return fail(state, `Unknown action: ${action.type}`);
  }
}
