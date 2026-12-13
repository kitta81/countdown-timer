import { describe, expect, it } from 'vitest';
import { COUNTDOWNS_KEY, loadCountdowns, parseCountdowns, saveCountdowns } from './storage';
import type { Countdown } from './types';

const items: Countdown[] = [
  { id: 'a', title: '発売日', targetAt: 1_800_000_000_000 },
  { id: 'b', title: '旅行', targetAt: 1_900_000_000_000 },
];

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    map,
  };
}

describe('parseCountdowns', () => {
  it('保存形式を読み戻す', () => {
    expect(parseCountdowns(JSON.stringify({ version: 1, items }))).toEqual(items);
  });

  it('null・壊れたJSON・想定外の形は空配列にする', () => {
    expect(parseCountdowns(null)).toEqual([]);
    expect(parseCountdowns('{broken')).toEqual([]);
    expect(parseCountdowns('"text"')).toEqual([]);
    expect(parseCountdowns(JSON.stringify({ version: 99, items }))).toEqual([]);
    expect(parseCountdowns(JSON.stringify({ version: 1, items: 'x' }))).toEqual([]);
  });

  it('不正な要素だけを除いて読み込む', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        items[0],
        { id: 1, title: 'x', targetAt: 1 },
        { id: 'c', title: '', targetAt: 1 },
        { id: 'd', title: 'y', targetAt: 'soon' },
        null,
      ],
    });
    expect(parseCountdowns(raw)).toEqual([items[0]]);
  });
});

describe('loadCountdowns / saveCountdowns', () => {
  it('保存して読み戻せる', () => {
    const storage = fakeStorage();
    saveCountdowns(items, storage);
    expect(storage.map.has(COUNTDOWNS_KEY)).toBe(true);
    expect(loadCountdowns(storage)).toEqual(items);
  });

  it('未保存なら空配列を返す', () => {
    expect(loadCountdowns(fakeStorage())).toEqual([]);
  });
});
