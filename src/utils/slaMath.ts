export function clampFraction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function computeElapsedFraction(
  slaDueAt: string | null | undefined,
  slaWindowSeconds: number | null | undefined,
  nowMs: number,
  slaPausedAt?: string | null,
  fallbackFraction = 0
): number {
  if (!slaDueAt || !slaWindowSeconds || slaWindowSeconds <= 0) {
    return clampFraction(fallbackFraction);
  }
  const dueMs = Date.parse(slaDueAt);
  if (Number.isNaN(dueMs)) {
    return clampFraction(fallbackFraction);
  }
  const referenceMs =
    slaPausedAt && !Number.isNaN(Date.parse(slaPausedAt))
      ? Date.parse(slaPausedAt)
      : nowMs;
  const remainingSec = (dueMs - referenceMs) / 1000;
  return clampFraction(1 - remainingSec / slaWindowSeconds);
}

export function formatRemainingDuration(
  slaDueAt: string | null | undefined,
  nowMs: number
): string {
  if (!slaDueAt) return '--';
  const dueMs = Date.parse(slaDueAt);
  if (Number.isNaN(dueMs)) return '--';
  const diffSec = Math.round((dueMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  if (hrs > 0) {
    return `${diffSec < 0 ? '-' : ''}${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${diffSec < 0 ? '-' : ''}${mins}m ${String(secs).padStart(2, '0')}s`;
}
