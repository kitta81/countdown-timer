import type { Countdown } from './types';

export const COUNTDOWNS_KEY = 'countdown-timer-items';
export const SCHEMA_VERSION = 1;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function isCountdown(value: unknown): value is Countdown {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id !== '' &&
    typeof item.title === 'string' &&
    item.title.trim() !== '' &&
    typeof item.targetAt === 'number' &&
    Number.isFinite(item.targetAt)
  );
}

// 保存文字列を読み解く。壊れたデータや未知のバージョンは空配列にし、
// 不正な要素だけを除いて読み込む。
export function parseCountdowns(raw: string | null): Countdown[] {
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (typeof parsed !== 'object' || parsed === null) return [];
  const data = parsed as Record<string, unknown>;
  if (data.version !== SCHEMA_VERSION || !Array.isArray(data.items)) return [];
  return data.items.filter(isCountdown);
}

export function loadCountdowns(storage: StorageLike = localStorage): Countdown[] {
  return parseCountdowns(storage.getItem(COUNTDOWNS_KEY));
}

export function saveCountdowns(items: Countdown[], storage: StorageLike = localStorage): void {
  storage.setItem(COUNTDOWNS_KEY, JSON.stringify({ version: SCHEMA_VERSION, items }));
}
