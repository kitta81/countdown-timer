import type { Countdown } from './types';

export const COUNTDOWNS_KEY = 'countdown-timer-items';
export const SCHEMA_VERSION = 2;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasValidBase(item: Record<string, unknown>): boolean {
  return (
    typeof item.id === 'string' &&
    item.id !== '' &&
    typeof item.title === 'string' &&
    item.title.trim() !== '' &&
    typeof item.targetAt === 'number' &&
    Number.isFinite(item.targetAt)
  );
}

function isCountdown(value: unknown): value is Countdown {
  return isRecord(value) && hasValidBase(value) && typeof value.memo === 'string';
}

// version 1（メモなし）の要素を現行形式へ移行する。
function migrateV1Item(value: unknown): Countdown | null {
  if (!isRecord(value) || !hasValidBase(value)) return null;
  return {
    id: value.id as string,
    title: value.title as string,
    targetAt: value.targetAt as number,
    memo: '',
  };
}

// 保存文字列を読み解く。壊れたデータや未知のバージョンは空配列にし、
// 不正な要素だけを除いて読み込む。version 1 はメモ空文字で移行する。
export function parseCountdowns(raw: string | null): Countdown[] {
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items)) return [];
  if (parsed.version === SCHEMA_VERSION) return parsed.items.filter(isCountdown);
  if (parsed.version === 1) {
    return parsed.items.map(migrateV1Item).filter((item): item is Countdown => item !== null);
  }
  return [];
}

export function loadCountdowns(storage: StorageLike = localStorage): Countdown[] {
  return parseCountdowns(storage.getItem(COUNTDOWNS_KEY));
}

export function saveCountdowns(items: Countdown[], storage: StorageLike = localStorage): void {
  storage.setItem(COUNTDOWNS_KEY, JSON.stringify({ version: SCHEMA_VERSION, items }));
}
