import { COUNTDOWN_COLORS } from './logic';
import type { Countdown, CountdownColor } from './types';

export const COUNTDOWNS_KEY = 'countdown-timer-items';
export const SCHEMA_VERSION = 4;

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

// 色ラベルの定義は COUNTDOWN_COLORS（logic.ts）に一元化し、ここでは値だけを取り出す
const COUNTDOWN_COLOR_VALUES: CountdownColor[] = COUNTDOWN_COLORS.map((c) => c.value);

function isCountdownColor(value: unknown): value is CountdownColor {
  return typeof value === 'string' && COUNTDOWN_COLOR_VALUES.includes(value as CountdownColor);
}

function isCountdown(value: unknown): value is Countdown {
  return (
    isRecord(value) &&
    hasValidBase(value) &&
    typeof value.memo === 'string' &&
    typeof value.pinned === 'boolean' &&
    isCountdownColor(value.color)
  );
}

// version 1（メモなし）・version 2（ピン留めなし）・version 3（色ラベルなし）の
// 要素を現行形式へ移行する。旧形式にない項目は既定値（メモ空文字・未ピン留め・色なし）にする。
function migrateLegacyItem(value: unknown, version: 1 | 2 | 3): Countdown | null {
  if (!isRecord(value) || !hasValidBase(value)) return null;
  if (version >= 2 && typeof value.memo !== 'string') return null;
  if (version === 3 && typeof value.pinned !== 'boolean') return null;
  return {
    id: value.id as string,
    title: value.title as string,
    targetAt: value.targetAt as number,
    memo: version >= 2 ? (value.memo as string) : '',
    pinned: version === 3 ? (value.pinned as boolean) : false,
    color: 'none',
  };
}

// 保存文字列を読み解く。壊れたデータや未知のバージョンは空配列にし、
// 不正な要素だけを除いて読み込む。version 1 はメモ空文字・未ピン留め・色なし、
// version 2 は未ピン留め・色なし、version 3 は色なしで移行する。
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
  if (parsed.version === 1 || parsed.version === 2 || parsed.version === 3) {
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
