import { describe, expect, it } from 'vitest';
import { COUNTDOWNS_KEY, loadCountdowns, parseCountdowns, saveCountdowns } from './storage';
import type { Countdown } from './types';

const items: Countdown[] = [
  { id: 'a', title: '発売日', targetAt: 1_800_000_000_000, memo: '開場は9時' },
  { id: 'b', title: '旅行', targetAt: 1_900_000_000_000, memo: '' },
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
    expect(parseCountdowns(JSON.stringify({ version: 2, items }))).toEqual(items);
  });

  it('null・壊れたJSON・想定外の形は空配列にする', () => {
    expect(parseCountdowns(null)).toEqual([]);
    expect(parseCountdowns('{broken')).toEqual([]);
    expect(parseCountdowns('"text"')).toEqual([]);
    expect(parseCountdowns(JSON.stringify({ version: 99, items }))).toEqual([]);
    expect(parseCountdowns(JSON.stringify({ version: 2, items: 'x' }))).toEqual([]);
  });

  it('不正な要素だけを除いて読み込む', () => {
    const raw = JSON.stringify({
      version: 2,
      items: [
        items[0],
        { id: 1, title: 'x', targetAt: 1, memo: '' },
        { id: 'c', title: '', targetAt: 1, memo: '' },
        { id: 'd', title: 'y', targetAt: 'soon', memo: '' },
        { id: 'e', title: 'z', targetAt: 1, memo: 42 },
        null,
      ],
    });
    expect(parseCountdowns(raw)).toEqual([items[0]]);
  });
});

describe('version 1 からの移行', () => {
  it('メモのない旧形式をメモ空文字で読み込む', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [{ id: 'a', title: '発売日', targetAt: 1_800_000_000_000 }],
    });
    expect(parseCountdowns(raw)).toEqual([
      { id: 'a', title: '発売日', targetAt: 1_800_000_000_000, memo: '' },
    ]);
  });

  it('旧形式でも不正な要素だけを除いて読み込む', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        { id: 'a', title: '発売日', targetAt: 1 },
        { id: 'b', title: '', targetAt: 1 },
      ],
    });
    expect(parseCountdowns(raw)).toEqual([{ id: 'a', title: '発売日', targetAt: 1, memo: '' }]);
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
