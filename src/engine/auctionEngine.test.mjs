// Run with: npm test   (uses Node's built-in test runner, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reduce, initialState, teamStats, summary, STATUS, PHASE, TIMER_MS, timerRemaining } from './auctionEngine.js';

// tiny driver: apply an action, throw on error unless told otherwise
let clock = 1_000_000;
const run = (s, action, { expectError } = {}) => {
  clock += 1000;
  const r = reduce(s, action, clock);
  if (expectError) {
    assert.ok(r.error, `expected an error for ${action.type}`);
    if (expectError !== true) assert.match(r.error, expectError);
    assert.equal(r.state, s, 'state must be untouched on error');
  } else {
    assert.equal(r.error, null, `${action.type} failed: ${r.error}`);
  }
  return r.state;
};

const onBlock = (s, playerId) => run(run(s, { type: 'select_player', playerId }), { type: 'start_auction' });

test('full flow: select → start → bid → sold deducts budget and fills squad', () => {
  let s = initialState();
  const budgetBefore = teamStats(s, 'team-1').remaining;
  s = run(s, { type: 'select_player', playerId: 'player-1' });
  assert.equal(s.players[0].status, STATUS.IN_AUCTION);
  assert.equal(s.auction.live.phase, PHASE.READY);
  s = run(s, { type: 'start_auction' });
  assert.equal(timerRemaining(s.auction.live.timer, clock), TIMER_MS);
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 5000 });
  s = run(s, { type: 'add_bid', teamId: 'team-2', amount: 7500 });
  s = run(s, { type: 'mark_sold' });
  assert.equal(s.players[0].status, STATUS.SOLD);
  assert.equal(s.players[0].soldTo, 'team-2');
  assert.equal(s.players[0].soldPrice, 7500);
  assert.equal(teamStats(s, 'team-2').remaining, 30000 - 7500);
  assert.equal(teamStats(s, 'team-2').count, 1);
  assert.equal(teamStats(s, 'team-1').remaining, budgetBefore, 'losing bidder pays nothing');
  s = run(s, { type: 'next_player' });
  assert.equal(s.auction.live.phase, PHASE.WAITING);
});

test('bid rules: base price floor, strictly higher, no self-outbid, timer reset', () => {
  let s = onBlock(initialState(), 'player-1'); // base 5000
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 4000 }, { expectError: /base price/ });
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 5000 });
  s = run(s, { type: 'add_bid', teamId: 'team-2', amount: 5000 }, { expectError: /higher/ });
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 6000 }, { expectError: /already holds/ });
  // pause, then a bid restarts a full 20s clock
  s = run(s, { type: 'pause_timer' });
  assert.equal(s.auction.live.timer.status, 'paused');
  s = run(s, { type: 'add_bid', teamId: 'team-2', amount: 6000 });
  assert.equal(s.auction.live.timer.status, 'running');
  assert.equal(timerRemaining(s.auction.live.timer, clock), TIMER_MS);
});

test('custom auction timer is used at start and reset after each bid', () => {
  let s = run(run(initialState(), { type: 'select_player', playerId: 'player-1' }), { type: 'start_auction', durationSeconds: 45 });
  assert.equal(timerRemaining(s.auction.live.timer, clock), 45000);
  assert.equal(s.auction.live.timer.durationMs, 45000);
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 5000 });
  assert.equal(timerRemaining(s.auction.live.timer, clock), 45000);
});

test('invalid custom auction timer is rejected without changing state', () => {
  const ready = run(initialState(), { type: 'select_player', playerId: 'player-1' });
  run(ready, { type: 'start_auction', durationSeconds: 0 }, { expectError: /between 1 and 300 seconds/ });
});

test('pause / resume keeps the remaining time', () => {
  let s = onBlock(initialState(), 'player-1');
  const t0 = s.auction.live.timer.endsAt - TIMER_MS;
  s = reduce(s, { type: 'pause_timer' }, t0 + 8000).state;
  assert.equal(s.auction.live.timer.remainingMs, 12000);
  s = reduce(s, { type: 'resume_timer' }, t0 + 60000).state;
  assert.equal(timerRemaining(s.auction.live.timer, t0 + 60000), 12000);
});

test('budget is never exceeded', () => {
  let s = onBlock(initialState(), 'player-1');
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 30001 }, { expectError: /only has/ });
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 30000 }); // exactly the purse is fine
  s = run(s, { type: 'mark_sold' });
  assert.equal(teamStats(s, 'team-1').remaining, 0);
});

test('squad size is never exceeded', () => {
  let s = initialState();
  // team-1 buys three players (max squad 3)
  for (const id of ['player-10', 'player-11', 'player-12']) {
    s = onBlock(s, id);
    s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 2000 });
    s = run(s, { type: 'mark_sold' });
    s = run(s, { type: 'next_player' });
  }
  assert.equal(teamStats(s, 'team-1').count, 3);
  s = onBlock(s, 'player-9');
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 2500 }, { expectError: /full squad/ });
});

test('squad limit can be raised per team independently', () => {
  let s = initialState();
  s = run(s, { type: 'save_team', team: { ...s.teams[0], maxSquad: 5, budget: 12345 } });
  assert.equal(s.teams[0].maxSquad, 5);
  assert.equal(s.teams[0].budget, 12345);
  assert.equal(s.teams[1].maxSquad, 3);
  assert.equal(s.teams[1].budget, 30000);
});

test('a sold player cannot be sold or selected twice', () => {
  let s = onBlock(initialState(), 'player-1');
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 5000 });
  s = run(s, { type: 'mark_sold' });
  s = run(s, { type: 'mark_sold' }, { expectError: true });
  s = run(s, { type: 'select_player', playerId: 'player-2' }, { expectError: /Next Player/ });
  s = run(s, { type: 'next_player' });
  s = run(s, { type: 'select_player', playerId: 'player-1' }, { expectError: /already been sold/ });
  assert.equal(teamStats(s, 'team-1').spent, 5000, 'money deducted exactly once');
});

test('unsold players cost nothing and can be offered again', () => {
  let s = onBlock(initialState(), 'player-3');
  s = run(s, { type: 'add_bid', teamId: 'team-3', amount: 3500 });
  s = run(s, { type: 'mark_unsold' });
  assert.equal(s.players[2].status, STATUS.UNSOLD);
  assert.equal(teamStats(s, 'team-3').spent, 0);
  s = run(s, { type: 'next_player' });
  s = run(s, { type: 'select_player', playerId: 'player-3' }); // re-offer
  assert.equal(s.players[2].status, STATUS.IN_AUCTION);
});

test('mark sold needs a bid', () => {
  let s = onBlock(initialState(), 'player-1');
  run(s, { type: 'mark_sold' }, { expectError: /No bids/ });
});

test('undo restores budget, squad, player status and keeps history', () => {
  let s = onBlock(initialState(), 'player-1');
  s = run(s, { type: 'add_bid', teamId: 'team-4', amount: 6000 });
  const before = { players: s.players, live: s.auction.live };
  s = run(s, { type: 'mark_sold' });
  assert.equal(teamStats(s, 'team-4').spent, 6000);
  s = run(s, { type: 'undo' }); // undo SOLD
  assert.equal(teamStats(s, 'team-4').spent, 0);
  assert.equal(teamStats(s, 'team-4').count, 0);
  assert.equal(s.players[0].status, STATUS.IN_AUCTION);
  assert.equal(s.players[0].soldTo, null);
  assert.deepEqual(s.players, before.players);
  assert.equal(s.auction.live.phase, PHASE.BIDDING);
  assert.equal(s.auction.live.bids.length, 1);
  assert.equal(s.auction.live.timer.status, 'paused');
  // history is preserved: the SOLD line is still there, flagged undone, plus an UNDO line
  const types = s.auction.history.map((h) => h.type);
  assert.ok(types.includes('SOLD') && types.includes('UNDO'));
  assert.equal(s.auction.history.find((h) => h.type === 'SOLD').undone, true);
  // undo a bid, then the player selection
  s = run(s, { type: 'undo' });
  assert.equal(s.auction.live.bids.length, 0);
  s = run(s, { type: 'undo' }); // START
  s = run(s, { type: 'undo' }); // LIVE (select)
  assert.equal(s.players[0].status, STATUS.AVAILABLE);
  assert.equal(s.auction.live.phase, PHASE.WAITING);
  assert.equal(s.auction.lotCounter, 0);
  run(s, { type: 'undo' }, { expectError: /Nothing to undo/ });
});

test('undo of an UNSOLD mark returns the player to the block', () => {
  let s = onBlock(initialState(), 'player-5');
  s = run(s, { type: 'mark_unsold' });
  s = run(s, { type: 'undo' });
  assert.equal(s.players[4].status, STATUS.IN_AUCTION);
  assert.equal(s.auction.live.phase, PHASE.BIDDING);
});

test('switching the selected player before bidding restores the previous one', () => {
  let s = run(initialState(), { type: 'select_player', playerId: 'player-1' });
  s = run(s, { type: 'select_player', playerId: 'player-2' });
  assert.equal(s.players[0].status, STATUS.AVAILABLE);
  assert.equal(s.players[1].status, STATUS.IN_AUCTION);
  assert.equal(s.auction.lotCounter, 1, 'switching does not burn a lot number');
});

test('only one player on the block while bidding', () => {
  let s = onBlock(initialState(), 'player-1');
  run(s, { type: 'select_player', playerId: 'player-2' }, { expectError: /Finish the current/ });
});

test('team edits cannot break existing purchases', () => {
  let s = onBlock(initialState(), 'player-1');
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 9000 });
  s = run(s, { type: 'mark_sold' });
  run(s, { type: 'save_team', team: { ...s.teams[0], budget: 5000 } }, { expectError: /already spent/ });
  run(s, { type: 'save_team', team: { ...s.teams[0], maxSquad: 0 } }, { expectError: true });
  run(s, { type: 'delete_team', teamId: 'team-1' }, { expectError: /purchased/ });
});

test('player validation + CSV import + delete', () => {
  let s = initialState();
  run(s, { type: 'save_player', player: { name: 'X', position: 'FWD', basePrice: 1000, photo: '' } }, { expectError: /photograph/ });
  run(s, { type: 'save_player', player: { name: 'X', position: 'ST', basePrice: 1000, photo: 'p' } }, { expectError: /position/ });
  s = run(s, { type: 'save_player', player: { name: 'New Guy', position: 'GK', basePrice: 1000, photo: 'data:x' } });
  assert.equal(s.players.length, 13);
  s = run(s, { type: 'import_players', rows: [{ name: 'A', position: 'DEF', basePrice: 2000 }, { name: 'bad', error: 'x' }] });
  assert.equal(s.players.length, 14);
  s = run(s, { type: 'delete_player', playerId: s.players[13].id });
  assert.equal(s.players.length, 13);
});

test('reset modes and dashboard summary', () => {
  let s = onBlock(initialState(), 'player-1');
  s = run(s, { type: 'add_bid', teamId: 'team-1', amount: 5000 });
  s = run(s, { type: 'mark_sold' });
  assert.deepEqual({ ...summary(s) }, { total: 12, sold: 1, unsold: 0, remainingBudget: 6 * 30000 - 5000, pending: 11 });
  s = run(s, { type: 'reset', mode: 'auction' });
  assert.equal(summary(s).sold, 0);
  assert.equal(s.auction.history.length, 0);
  assert.equal(s.teams.length, 6);
  s = run(s, { type: 'reset', mode: 'players' });
  assert.equal(s.players.length, 0);
});
