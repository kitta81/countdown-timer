import type { Countdown } from './types';

export const COUNTDOWNS_KEY = 'countdown-timer-items';
export const SCHEMA_VERSION = 3;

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
  return (
    isRecord(value) &&
    hasValidBase(value) &&
    typeof value.memo === 'string' &&
    typeof value.pinned === 'boolean'
  );
}

// version 1（メモなし）・version 2（ピン留めなし）の要素を現行形式へ移行する。
function migrateLegacyItem(value: unknown, version: 1 | 2): Countdown | null {
  if (!isRecord(value) || !hasValidBase(value)) return null;
  if (version === 2 && typeof value.memo !== 'string') return null;
  return {
    id: value.id as string,
    title: value.title as string,
    targetAt: value.targetAt as number,
    memo: version === 2 ? (value.memo as string) : '',
    pinned: false,
  };
}

// 保存文字列を読み解く。壊れたデータや未知のバージョンは空配列にし、
// 不正な要素だけを除いて読み込む。version 1 はメモ空文字・未ピン留め、
// version 2 は未ピン留めで移行する。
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
  if (parsed.version === 1 || parsed.version === 2) {
    const version = parsed.version;
    return parsed.items
      .map((item) => migrateLegacyItem(item, version))
      .filter((item): item is Countdown => item !== null);
  }
  return [];
}

export function loadCountdowns(storage: StorageLike = localStorage): Countdown[] {
  return parseCountdowns(storage.getItem(COUNTDOWNS_KEY));
}

export function saveCountdowns(items: Countdown[], storage: StorageLike = localStorage): void {
  storage.setItem(COUNTDOWNS_KEY, JSON.stringify({ version: SCHEMA_VERSION, items }));
}
