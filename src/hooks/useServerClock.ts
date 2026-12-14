import { useEffect, useState } from 'react';

let clockOffsetMs = 0;
const listeners = new Set<() => void>();

/**
 * Updates the shared client-to-server clock offset from either an ISO serverTime
 * field or the CORS-exposed HTTP `Date` response header.
 */
export function syncServerClock(serverTimeInput?: string | null): void {
  if (!serverTimeInput) return;
  const parsed = Date.parse(serverTimeInput);
  if (Number.isNaN(parsed)) return;
  clockOffsetMs = parsed - Date.now();
  listeners.forEach((fn) => fn());
}

export function getServerNowMs(): number {
  return Date.now() + clockOffsetMs;
}

export function resetServerClockForTest(): void {
  clockOffsetMs = 0;
}

/**
 * Shared 1-second ticking clock hook corrected for server clock drift.
 */
export function useServerClock(intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState<number>(() => getServerNowMs());

  useEffect(() => {
    const update = () => setNowMs(getServerNowMs());
    listeners.add(update);
    const timer = window.setInterval(update, intervalMs);
    return () => {
      listeners.delete(update);
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return nowMs;
}
