import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { store } from './store.js';
import { timerRemaining, TIMER_MS, currentPlayer, teamStats, summary } from '../engine/auctionEngine.js';

export const useAuctionState = () => useSyncExternalStore(store.subscribe, store.getState);
export const dispatch = (action) => store.dispatch(action);

/** Derived helpers so pages don't repeat the same useMemo plumbing. */
export function useDerived() {
  const state = useAuctionState();
  return useMemo(() => {
    const stats = Object.fromEntries(state.teams.map((t) => [t.id, teamStats(state, t.id)]));
    return { state, stats, player: currentPlayer(state), totals: summary(state), live: state.auction.live };
  }, [state]);
}

/** Live countdown derived from timestamps, so admin and display always agree. */
export function useCountdown(timer) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (timer.status !== 'running') return undefined;
    const id = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [timer.status, timer.endsAt]);
  const ms = timerRemaining(timer);
  return { ms, seconds: Math.ceil(ms / 1000), fraction: ms / (timer.durationMs ?? TIMER_MS), running: timer.status === 'running', expired: timer.status !== 'idle' && ms <= 0 };
}

/** Admin side: is a /display tab alive? (heartbeat every 2s, stale after 5s) */
export function useDisplayPresence() {
  const [lastSeen, setLastSeen] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    const off = store.adapter.onPresence((m) => m.role === 'display' && setLastSeen(Date.now()));
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => { off(); clearInterval(id); };
  }, []);
  return Date.now() - lastSeen < 5000;
}
