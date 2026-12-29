import { describe, expect, it } from 'vitest';
import {
  addCountdown,
  averageRemainingDays,
  countCountdownsByColor,
  countDueNextMonthCountdowns,
  countDueNextYearCountdowns,
  countDueThisMonthCountdowns,
  countDueThisWeekCountdowns,
  countDueThisYearCountdowns,
  countFinishedCountdowns,
  countPinnedCountdowns,
  duplicateCountdown,
  filterCountdowns,
  finishedCountdownPercent,
  pinnedCountdownPercent,
  filterPinnedCountdowns,
  formatCopyText,
  formatRemaining,
  formatTarget,
  nextCountdownId,
  remainingTime,
  removeCountdown,
  removeFinishedCountdowns,
  sortCountdowns,
  toggleCountdownPin,
  updateCountdownMemo,
  urgencyLevel,
} from './logic';
import type { Countdown, CountdownColor } from './types';

const item = (
  id: string,
  targetAt: number,
  title = id,
  memo = '',
  pinned = false,
  color: CountdownColor = 'none',
): Countdown => ({
  id,
  title,
  targetAt,
  memo,
  pinned,
  color,
});

describe('remainingTime', () => {
  it('残り時間を日・時・分・秒に分解する', () => {
    const now = Date.UTC(2026, 0, 1, 0, 0, 0);
    const target = now + ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000;
    expect(remainingTime(target, now)).toEqual({
      finished: false,
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    });
  });

  it('1秒未満の端数は切り上げる', () => {
    expect(remainingTime(1500, 1000)).toEqual({
      finished: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
    });
  });

  it('ちょうど期限・期限超過は終了として扱う', () => {
    expect(remainingTime(1000, 1000).finished).toBe(true);
    expect(remainingTime(999, 1000)).toEqual({
      finished: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });
});

describe('formatRemaining', () => {
  it('「あと○日 ○時間 ○分 ○秒」の形で表示する', () => {
    expect(formatRemaining({ finished: false, days: 2, hours: 3, minutes: 4, seconds: 5 })).toBe(
      'あと2日 3時間 4分 5秒',
    );
  });

  it('終了時は「終了」と表示する', () => {
    expect(formatRemaining({ finished: true, days: 0, hours: 0, minutes: 0, seconds: 0 })).toBe(
      '終了',
    );
  });

  it('単一単位では合計をその単位で表示し、端数は切り上げる', () => {
    const remaining = { finished: false, days: 1, hours: 12, minutes: 30, seconds: 30 };
    expect(formatRemaining(remaining, 'days')).toBe('あと2日');
    expect(formatRemaining(remaining, 'hours')).toBe('あと37時間');
    expect(formatRemaining(remaining, 'minutes')).toBe('あと2191分');
    expect(formatRemaining(remaining, 'seconds')).toBe('あと131430秒');
  });

  it('ちょうどの値は切り上げず、終了時は単位によらず「終了」', () => {
    expect(
      formatRemaining({ finished: false, days: 2, hours: 0, minutes: 0, seconds: 0 }, 'days'),
    ).toBe('あと2日');
    expect(
      formatRemaining({ finished: false, days: 0, hours: 2, minutes: 0, seconds: 0 }, 'hours'),
    ).toBe('あと2時間');
    expect(
      formatRemaining({ finished: true, days: 0, hours: 0, minutes: 0, seconds: 0 }, 'seconds'),
    ).toBe('終了');
  });
});

describe('sortCountdowns', () => {
  it('期限の近い順に並べ、終了したものは後ろに置く', () => {
    const now = 10_000;
    const items = [item('past', 5_000), item('far', 90_000), item('near', 20_000)];
    expect(sortCountdowns(items, now).map((i) => i.id)).toEqual(['near', 'far', 'past']);
    expect(items.map((i) => i.id)).toEqual(['past', 'far', 'near']);
  });

  it('ピン留め項目を先頭に置き、各グループ内は従来の並び順を保つ', () => {
    const now = 10_000;
    const items = [
      item('near', 20_000),
      item('pinned-far', 90_000, 'pinned-far', '', true),
      item('pinned-past', 5_000, 'pinned-past', '', true),
      item('past', 6_000),
    ];
    expect(sortCountdowns(items, now).map((i) => i.id)).toEqual([
      'pinned-far',
      'pinned-past',
      'near',
      'past',
    ]);
  });

  it('終了同士・未終了同士は期限順を保つ', () => {
    const items = [item('b', 2_000), item('a', 1_000), item('d', 9_000), item('c', 8_000)];
    expect(sortCountdowns(items, 5_000).map((i) => i.id)).toEqual(['c', 'd', 'a', 'b']);
  });
});

describe('addCountdown / removeCountdown', () => {
  it('タイトルを整えて追加し、元の配列を変更しない', () => {
    const items = [item('a', 1_000)];
    const next = addCountdown(items, item('b', 2_000, '  発売日  ', '  持ち物: 水筒  '));
    expect(next).toEqual([item('a', 1_000), item('b', 2_000, '発売日', '持ち物: 水筒')]);
    expect(items).toHaveLength(1);
  });

  it('指定したIDだけを削除する', () => {
    const items = [item('a', 1_000), item('b', 2_000)];
    expect(removeCountdown(items, 'a')).toEqual([item('b', 2_000)]);
    expect(removeCountdown(items, 'missing')).toEqual(items);
  });

  it('期限ちょうど・期限超過の項目だけを一括削除し、元の配列を変更しない', () => {
    const items = [item('past', 9_999), item('exact', 10_000), item('future', 10_001)];
    expect(removeFinishedCountdowns(items, 10_000)).toEqual([item('future', 10_001)]);
    expect(items).toHaveLength(3);
  });

  it('終了した項目がないときは全件残す', () => {
    const items = [item('a', 20_000), item('b', 30_000)];
    expect(removeFinishedCountdowns(items, 10_000)).toEqual(items);
    expect(removeFinishedCountdowns([], 10_000)).toEqual([]);
  });
});

describe('urgencyLevel', () => {
  const now = Date.UTC(2026, 0, 1, 0, 0, 0);
  const HOUR = 3600 * 1000;

  it('残り1時間以内は imminent（ちょうど1時間を含む）', () => {
    expect(urgencyLevel(now + 30 * 60 * 1000, now)).toBe('imminent');
    expect(urgencyLevel(now + HOUR, now)).toBe('imminent');
  });

  it('残り1時間超〜24時間以内は soon（ちょうど24時間を含む）', () => {
    expect(urgencyLevel(now + HOUR + 1, now)).toBe('soon');
    expect(urgencyLevel(now + 12 * HOUR, now)).toBe('soon');
    expect(urgencyLevel(now + 24 * HOUR, now)).toBe('soon');
  });

  it('残り24時間超は normal', () => {
    expect(urgencyLevel(now + 24 * HOUR + 1, now)).toBe('normal');
    expect(urgencyLevel(now + 7 * 24 * HOUR, now)).toBe('normal');
  });

  it('期限ちょうど・期限超過は finished', () => {
    expect(urgencyLevel(now, now)).toBe('finished');
    expect(urgencyLevel(now - 1, now)).toBe('finished');
  });
});

describe('formatTarget', () => {
  it('目標日時を日本語で表示する', () => {
    const target = new Date(2026, 11, 31, 23, 59).getTime();
    expect(formatTarget(target)).toContain('2026年12月31日');
    expect(formatTarget(target)).toContain('23:59');
  });
});

describe('formatCopyText', () => {
  it('タイトル・残り日数・目標日時を含むテキストを作る', () => {
    const now = new Date(2026, 0, 1, 0, 0).getTime();
    const target = new Date(2026, 0, 3, 4, 5).getTime();
    const text = formatCopyText(item('a', target, '発売日'), now);
    expect(text).toContain('発売日: あと2日 4時間 5分 0秒');
    expect(text).toContain('目標: 2026年1月3日');
  });

  it('表示単位を指定するとコピー用テキストもその単位になる', () => {
    const now = new Date(2026, 0, 1, 0, 0).getTime();
    const target = new Date(2026, 0, 3, 4, 5).getTime();
    expect(formatCopyText(item('a', target, '発売日'), now, 'hours')).toContain(
      '発売日: あと53時間',
    );
  });

  it('終了時は終了と目標日時を含むテキストを作る', () => {
    const target = new Date(2026, 0, 3, 4, 5).getTime();
    const text = formatCopyText(item('a', target, '発売日'), target);
    expect(text).toContain('発売日: 終了');
    expect(text).toContain('目標: 2026年1月3日');
  });
});

describe('duplicateCountdown', () => {
  it('タイトルに「のコピー」を付け、同じ目標日時で末尾に追加し、元の配列を変更しない', () => {
    const items = [item('a', 1_000, '発売日', '開場は9時'), item('b', 2_000, '旅行')];
    const next = duplicateCountdown(items, 'a', 'a-copy');
    expect(next).toEqual([
      item('a', 1_000, '発売日', '開場は9時'),
      item('b', 2_000, '旅行'),
      item('a-copy', 1_000, '発売日のコピー', '開場は9時'),
    ]);
    expect(items).toHaveLength(2);
  });

  it('複製を複製すると「のコピーのコピー」になる', () => {
    const items = [item('a', 1_000, '発売日のコピー')];
    expect(duplicateCountdown(items, 'a', 'c')[1].title).toBe('発売日のコピーのコピー');
  });

  it('存在しないIDでは一覧を変えない', () => {
    const items = [item('a', 1_000, '発売日')];
    // 参照がそのまま返ることで、React の不要な再レンダリングを防ぐ
    expect(duplicateCountdown(items, 'missing', 'c')).toBe(items);
    expect(duplicateCountdown([], 'a', 'c')).toEqual([]);
  });
});

describe('updateCountdownMemo', () => {
  it('指定した項目のメモだけを前後の空白を整えて更新し、元の配列を変更しない', () => {
    const items = [item('a', 1_000, '発売日', '旧メモ'), item('b', 2_000, '旅行', 'そのまま')];
    const next = updateCountdownMemo(items, 'a', '  新しいメモ  ');
    expect(next).toEqual([
      item('a', 1_000, '発売日', '新しいメモ'),
      item('b', 2_000, '旅行', 'そのまま'),
    ]);
    expect(items[0].memo).toBe('旧メモ');
  });

  it('空文字で保存するとメモが消える', () => {
    const items = [item('a', 1_000, '発売日', '旧メモ')];
    expect(updateCountdownMemo(items, 'a', '   ')[0].memo).toBe('');
  });

  it('存在しないIDでは一覧を変えない', () => {
    const items = [item('a', 1_000, '発売日')];
    expect(updateCountdownMemo(items, 'missing', 'メモ')).toBe(items);
  });
});

describe('toggleCountdownPin', () => {
  it('ピン留めを切り替え、元の配列を変更しない', () => {
    const items = [item('a', 1_000), item('b', 2_000, 'b', '', true)];
    expect(toggleCountdownPin(items, 'a')).toEqual([
      item('a', 1_000, 'a', '', true),
      item('b', 2_000, 'b', '', true),
    ]);
    expect(toggleCountdownPin(items, 'b')[1]?.pinned).toBe(false);
    expect(items[0]?.pinned).toBe(false);
  });

  it('対象がなければ一覧を変えない', () => {
    const items = [item('a', 1_000)];
    expect(toggleCountdownPin(items, 'missing')).toEqual(items);
  });

  it('ピン留め項目を複製しても複製は未ピン留めになる', () => {
    const items = [item('a', 1_000, '発売日', '', true)];
    expect(duplicateCountdown(items, 'a', 'a-copy')[1]?.pinned).toBe(false);
  });
});

describe('色ラベル', () => {
  it('複製では色ラベルを引き継ぐ（ピン留めは引き継がない）', () => {
    const items = [item('a', 1_000, '発売日', '', true, 'blue')];
    const copy = duplicateCountdown(items, 'a', 'a-copy')[1];
    expect(copy?.color).toBe('blue');
    expect(copy?.pinned).toBe(false);
  });
});

describe('filterCountdowns', () => {
  const items = [
    item('1', 1000, '発売日', 'ライブのチケット'),
    item('2', 2000, '会議', '資料を準備'),
    item('3', 3000, 'Release Party', ''),
  ];

  it('タイトルの部分一致で絞り込む', () => {
    expect(filterCountdowns(items, '発売').map((i) => i.id)).toEqual(['1']);
  });

  it('メモの部分一致で絞り込む', () => {
    expect(filterCountdowns(items, '資料').map((i) => i.id)).toEqual(['2']);
  });

  it('大文字小文字を区別せず、前後の空白は無視する', () => {
    expect(filterCountdowns(items, '  release ').map((i) => i.id)).toEqual(['3']);
  });

  it('空文字・空白のみでは全件を返し、元の配列を変更しない', () => {
    expect(filterCountdowns(items, '')).toEqual(items);
    expect(filterCountdowns(items, '   ')).toEqual(items);
    expect(items).toHaveLength(3);
  });

  it('該当がなければ空配列を返す', () => {
    expect(filterCountdowns(items, '存在しない')).toEqual([]);
  });
});

describe('countFinishedCountdowns', () => {
  it('期限ちょうど・期限超過を終了済みとして数える', () => {
    const items = [item('past', 999), item('exact', 1000), item('future', 1001)];
    expect(countFinishedCountdowns(items, 1000)).toBe(2);
  });

  it('終了済みがなければ0、空配列でも0を返す', () => {
    expect(countFinishedCountdowns([item('future', 2000)], 1000)).toBe(0);
    expect(countFinishedCountdowns([], 1000)).toBe(0);
  });
});

describe('nextCountdownId', () => {
  it('未終了の中で最も期限が近い項目のIDを返す', () => {
    const items = [item('past', 500), item('far', 9000), item('near', 2000)];
    expect(nextCountdownId(items, 1000)).toBe('near');
  });
  it('同期限では登録順で先のものを返す', () => {
    expect(nextCountdownId([item('a', 2000), item('b', 2000)], 1000)).toBe('a');
  });
  it('未終了がなければnullを返す', () => {
    expect(nextCountdownId([item('past', 1000)], 1000)).toBeNull();
    expect(nextCountdownId([], 1000)).toBeNull();
  });
});

describe('finishedCountdownPercent', () => {
  it('終了済みの割合を四捨五入した整数%で返す', () => {
    expect(finishedCountdownPercent(2, 3)).toBe(67);
    expect(finishedCountdownPercent(1, 1)).toBe(100);
  });
  it('終了済みがなければ0、全0件でも0を返す', () => {
    expect(finishedCountdownPercent(0, 1)).toBe(0);
    expect(finishedCountdownPercent(0, 0)).toBe(0);
  });
});

describe('pinnedCountdownPercent', () => {
  it('ピン留め項目の割合を四捨五入した整数%で返す', () => {
    expect(pinnedCountdownPercent(2, 3)).toBe(67);
    expect(pinnedCountdownPercent(1, 1)).toBe(100);
  });
  it('ピン留めがなければ0、全0件でも0を返す', () => {
    expect(pinnedCountdownPercent(0, 1)).toBe(0);
    expect(pinnedCountdownPercent(0, 0)).toBe(0);
  });
});

describe('countPinnedCountdowns', () => {
  it('ピン留め項目だけを数える', () => {
    const items = [item('1', 1000, 'a', '', true), item('2', 2000), item('3', 3000, 'c', '', true)];
    expect(countPinnedCountdowns(items)).toBe(2);
  });
  it('ピン留めがなければ0、空配列でも0を返す', () => {
    expect(countPinnedCountdowns([item('1', 1000)])).toBe(0);
    expect(countPinnedCountdowns([])).toBe(0);
  });
});

describe('filterPinnedCountdowns', () => {
  it('ピン留め項目だけを返し、元の配列を変更しない', () => {
    const items = [
      item('1', 1000, 'a', '', true),
      item('2', 2000, 'b', '', false),
      item('3', 3000, 'c', '', true),
    ];
    expect(filterPinnedCountdowns(items).map((i) => i.id)).toEqual(['1', '3']);
    expect(items).toHaveLength(3);
  });

  it('ピン留めがなければ空配列を返す', () => {
    expect(filterPinnedCountdowns([item('1', 1000)])).toEqual([]);
    expect(filterPinnedCountdowns([])).toEqual([]);
  });
});

describe('countDueThisMonthCountdowns', () => {
  it('今月の月初・月末を数え、前月・翌月・翌年同月は数えない', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    const items = [
      item('month-start', new Date(2026, 11, 1, 0, 0, 0).getTime()),
      item('month-end', new Date(2026, 11, 31, 23, 59, 59).getTime()),
      item('prev-month', new Date(2026, 10, 30, 23, 59, 59).getTime()),
      item('next-month', new Date(2027, 0, 1, 0, 0, 0).getTime()),
      item('next-year-same-month', new Date(2027, 11, 15).getTime()),
    ];
    expect(countDueThisMonthCountdowns(items, now)).toBe(2);
  });
  it('今月期限がなければ0、空配列でも0を返す', () => {
    const now = new Date(2026, 11, 27).getTime();
    expect(countDueThisMonthCountdowns([item('next', new Date(2027, 0, 15).getTime())], now)).toBe(
      0,
    );
    expect(countDueThisMonthCountdowns([], now)).toBe(0);
  });
});

describe('countCountdownsByColor', () => {
  it('全色（なし含む）の件数を定義順に返し、合計が全件数と一致する', () => {
    const items = [
      item('1', 1000, 'a', '', false, 'blue'),
      item('2', 2000, 'b', '', false, 'none'),
      item('3', 3000, 'c', '', false, 'blue'),
      item('4', 4000, 'd', '', false, 'red'),
    ];
    const counts = countCountdownsByColor(items);
    expect(counts).toEqual([
      { value: 'none', label: 'なし', count: 1, percent: 25 },
      { value: 'blue', label: '青', count: 2, percent: 50 },
      { value: 'green', label: '緑', count: 0, percent: 0 },
      { value: 'yellow', label: '黄', count: 0, percent: 0 },
      { value: 'red', label: '赤', count: 1, percent: 25 },
      { value: 'violet', label: '紫', count: 0, percent: 0 },
    ]);
    expect(counts.reduce((sum, c) => sum + c.count, 0)).toBe(items.length);
  });
  it('割合は四捨五入した整数%で返す', () => {
    const items = [
      item('1', 1000, 'a', '', false, 'blue'),
      item('2', 2000, 'b', '', false, 'none'),
      item('3', 3000, 'c', '', false, 'blue'),
    ];
    const counts = countCountdownsByColor(items);
    expect(counts.find((c) => c.value === 'blue')?.percent).toBe(67);
    expect(counts.find((c) => c.value === 'none')?.percent).toBe(33);
  });
  it('空配列では全色0件・0%を返す', () => {
    expect(countCountdownsByColor([]).every((c) => c.count === 0 && c.percent === 0)).toBe(true);
    expect(countCountdownsByColor([])).toHaveLength(6);
  });
});

describe('countDueNextMonthCountdowns', () => {
  it('来月の月初・月末を数え、今月・再来月・翌年同月は数えない（12月→翌年1月）', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    const items = [
      item('next-start', new Date(2027, 0, 1, 0, 0, 0).getTime()),
      item('next-end', new Date(2027, 0, 31, 23, 59, 59).getTime()),
      item('this-month', new Date(2026, 11, 31).getTime()),
      item('month-after-next', new Date(2027, 1, 1).getTime()),
      item('next-year-same-month', new Date(2028, 0, 15).getTime()),
    ];
    expect(countDueNextMonthCountdowns(items, now)).toBe(2);
  });
  it('来月期限がなければ0、空配列でも0を返す', () => {
    const now = new Date(2026, 5, 15).getTime();
    expect(countDueNextMonthCountdowns([item('this', new Date(2026, 5, 20).getTime())], now)).toBe(
      0,
    );
    expect(countDueNextMonthCountdowns([], now)).toBe(0);
  });
});

describe('countDueThisYearCountdowns', () => {
  it('今年の年初・年末を数え、前年・翌年は数えない', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    const items = [
      item('year-start', new Date(2026, 0, 1, 0, 0, 0).getTime()),
      item('year-end', new Date(2026, 11, 31, 23, 59, 59).getTime()),
      item('prev-year', new Date(2025, 11, 31, 23, 59, 59).getTime()),
      item('next-year', new Date(2027, 0, 1, 0, 0, 0).getTime()),
    ];
    expect(countDueThisYearCountdowns(items, now)).toBe(2);
  });
  it('今年期限がなければ0、空配列でも0を返す', () => {
    const now = new Date(2026, 5, 15).getTime();
    expect(countDueThisYearCountdowns([item('next', new Date(2027, 0, 15).getTime())], now)).toBe(
      0,
    );
    expect(countDueThisYearCountdowns([], now)).toBe(0);
  });
});

describe('countDueNextYearCountdowns', () => {
  it('来年の年初・年末を数え、今年・再来年は数えない', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    const items = [
      item('this-year-end', new Date(2026, 11, 31, 23, 59, 59).getTime()),
      item('next-year-start', new Date(2027, 0, 1, 0, 0, 0).getTime()),
      item('next-year-end', new Date(2027, 11, 31, 23, 59, 59).getTime()),
      item('year-after', new Date(2028, 0, 1, 0, 0, 0).getTime()),
    ];
    expect(countDueNextYearCountdowns(items, now)).toBe(2);
  });
  it('来年期限がなければ0、空配列でも0を返す', () => {
    const now = new Date(2026, 5, 15).getTime();
    expect(countDueNextYearCountdowns([item('this', new Date(2026, 11, 31).getTime())], now)).toBe(
      0,
    );
    expect(countDueNextYearCountdowns([], now)).toBe(0);
  });
});

describe('averageRemainingDays', () => {
  const DAY = 86400000;
  it('未終了項目の残り日数（実時間差の日換算）の平均を返す', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    expect(averageRemainingDays([item('a', now + DAY), item('b', now + 3 * DAY)], now)).toBe(2);
    expect(averageRemainingDays([item('a', now + DAY / 2), item('b', now + 1.5 * DAY)], now)).toBe(
      1,
    );
  });
  it('終了済み・期限ちょうどは含めず、未終了がなければnullを返す', () => {
    const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    expect(
      averageRemainingDays(
        [item('past', now - DAY), item('exact', now), item('future', now + 2 * DAY)],
        now,
      ),
    ).toBe(2);
    expect(averageRemainingDays([item('past', now - DAY)], now)).toBeNull();
    expect(averageRemainingDays([], now)).toBeNull();
  });
});

describe('countDueThisWeekCountdowns', () => {
  it('今週（月曜始まり）の初日・最終日を数え、前週・翌週は数えない', () => {
    // 2026-12-30 は水曜。今週は 12/28（月）〜 2027-01-03（日）
    const now = new Date(2026, 11, 30, 12, 0, 0).getTime();
    const items = [
      item('week-start', new Date(2026, 11, 28, 0, 0, 0).getTime()),
      item('week-end', new Date(2027, 0, 3, 23, 59, 59).getTime()),
      item('prev-week', new Date(2026, 11, 27, 23, 59, 59).getTime()),
      item('next-week', new Date(2027, 0, 4, 0, 0, 0).getTime()),
    ];
    expect(countDueThisWeekCountdowns(items, now)).toBe(2);
  });
  it('日曜が現在時刻でも直前の月曜始まりの週で数える', () => {
    // 2027-01-03 は日曜。今週は 2026-12-28（月）始まり
    const now = new Date(2027, 0, 3, 12, 0, 0).getTime();
    const items = [
      item('monday', new Date(2026, 11, 28, 10, 0, 0).getTime()),
      item('next-monday', new Date(2027, 0, 4, 10, 0, 0).getTime()),
    ];
    expect(countDueThisWeekCountdowns(items, now)).toBe(1);
  });
  it('今週期限がなければ0、空配列でも0を返す', () => {
    const now = new Date(2026, 11, 30).getTime();
    expect(countDueThisWeekCountdowns([item('next', new Date(2027, 0, 10).getTime())], now)).toBe(
      0,
    );
    expect(countDueThisWeekCountdowns([], now)).toBe(0);
  });
});
