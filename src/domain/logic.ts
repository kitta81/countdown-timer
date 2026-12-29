import type { Countdown, CountdownColor, DisplayUnit, RemainingTime, UrgencyLevel } from './types';

// 色ラベルの選択肢（値と表示名）。フォームの選択とカードのバッジ表示で使う。
export const COUNTDOWN_COLORS: { value: CountdownColor; label: string }[] = [
  { value: 'none', label: 'なし' },
  { value: 'blue', label: '青' },
  { value: 'green', label: '緑' },
  { value: 'yellow', label: '黄' },
  { value: 'red', label: '赤' },
  { value: 'violet', label: '紫' },
];

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// 目標日時までの残り時間を分解する。1秒未満の端数は切り上げ、
// 期限ちょうど・超過は finished とする。
export function remainingTime(targetAt: number, now: number): RemainingTime {
  const diff = targetAt - now;
  if (diff <= 0) {
    return { finished: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.ceil(diff / SECOND_MS);
  const days = Math.floor((totalSeconds * SECOND_MS) / DAY_MS);
  const hours = Math.floor(((totalSeconds * SECOND_MS) % DAY_MS) / HOUR_MS);
  const minutes = Math.floor(((totalSeconds * SECOND_MS) % HOUR_MS) / MINUTE_MS);
  const seconds = totalSeconds % 60;
  return { finished: false, days, hours, minutes, seconds };
}

export function formatRemaining(remaining: RemainingTime, unit: DisplayUnit = 'standard'): string {
  if (remaining.finished) return '終了';
  if (unit === 'standard') {
    return `あと${remaining.days}日 ${remaining.hours}時間 ${remaining.minutes}分 ${remaining.seconds}秒`;
  }
  const totalSeconds =
    ((remaining.days * 24 + remaining.hours) * 60 + remaining.minutes) * 60 + remaining.seconds;
  switch (unit) {
    case 'days':
      return `あと${Math.ceil(totalSeconds / 86400)}日`;
    case 'hours':
      return `あと${Math.ceil(totalSeconds / 3600)}時間`;
    case 'minutes':
      return `あと${Math.ceil(totalSeconds / 60)}分`;
    case 'seconds':
      return `あと${totalSeconds}秒`;
  }
}

// 期限の近さを段階で返す。閾値は「以内」（ちょうどを含む）で判定する。
export function urgencyLevel(targetAt: number, now: number): UrgencyLevel {
  const diff = targetAt - now;
  if (diff <= 0) return 'finished';
  if (diff <= HOUR_MS) return 'imminent';
  if (diff <= DAY_MS) return 'soon';
  return 'normal';
}

// ピン留め項目を先頭グループに置き、各グループ内は期限の近い順に並べ、
// 終了したものはグループ内の後ろに置く。元の配列は変更しない。
export function sortCountdowns(items: Countdown[], now: number): Countdown[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const aFinished = a.targetAt <= now;
    const bFinished = b.targetAt <= now;
    if (aFinished !== bFinished) return aFinished ? 1 : -1;
    return a.targetAt - b.targetAt;
  });
}

// 指定した項目のピン留めを切り替える。対象がなければ一覧を変えない。元の配列は変更しない。
export function toggleCountdownPin(items: Countdown[], id: string): Countdown[] {
  if (!items.some((item) => item.id === id)) return items;
  return items.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item));
}

export function addCountdown(items: Countdown[], item: Countdown): Countdown[] {
  return [...items, { ...item, title: item.title.trim(), memo: item.memo.trim() }];
}

// 既存項目を複製する。目標日時・メモ・色ラベルはそのまま、タイトルに「のコピー」を付け、
// 新しいIDで末尾に追加する。複製はピン留めを引き継がず未ピン留めになる。
// 対象がなければ一覧を変えない。元の配列は変更しない。
export function duplicateCountdown(items: Countdown[], id: string, newId: string): Countdown[] {
  const source = items.find((item) => item.id === id);
  if (!source) return items;
  return [
    ...items,
    {
      id: newId,
      title: `${source.title}のコピー`,
      targetAt: source.targetAt,
      memo: source.memo,
      pinned: false,
      color: source.color,
    },
  ];
}

// 指定した項目のメモを更新する。前後の空白は整え、空文字でメモなしになる。
// 対象がなければ一覧を変えない。元の配列は変更しない。
export function updateCountdownMemo(items: Countdown[], id: string, memo: string): Countdown[] {
  if (!items.some((item) => item.id === id)) return items;
  return items.map((item) => (item.id === id ? { ...item, memo: memo.trim() } : item));
}

export function removeCountdown(items: Countdown[], id: string): Countdown[] {
  return items.filter((item) => item.id !== id);
}

// 期限ちょうど・期限超過の項目をすべて取り除く。元の配列は変更しない。
export function removeFinishedCountdowns(items: Countdown[], now: number): Countdown[] {
  return items.filter((item) => item.targetAt > now);
}

export function formatTarget(targetAt: number): string {
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(targetAt));
}

// コピー用テキスト。タイトル・残り時間（終了時は「終了」）・目標日時を含む
export function formatCopyText(
  item: Countdown,
  now: number,
  unit: DisplayUnit = 'standard',
): string {
  const remaining = formatRemaining(remainingTime(item.targetAt, now), unit);
  return `${item.title}: ${remaining}（目標: ${formatTarget(item.targetAt)}）`;
}

// タイトル・メモの部分一致で項目を絞り込む。大文字小文字は区別せず、
// 検索語の前後の空白は無視する。空・空白のみなら全件を返す。元の配列は変更しない。
export function filterCountdowns(items: Countdown[], query: string): Countdown[] {
  const keyword = query.trim().toLowerCase();
  if (keyword === '') return [...items];
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(keyword) || item.memo.toLowerCase().includes(keyword),
  );
}

// 終了済み（期限ちょうど・期限超過）の項目数を数える。
export function countFinishedCountdowns(items: Countdown[], now: number): number {
  return items.reduce((count, item) => (item.targetAt <= now ? count + 1 : count), 0);
}

// 次に期限が来る項目（未終了の中で最も期限が近いもの）のIDを返す。
// 同期限では登録順で先のもの。未終了がなければ null。
export function nextCountdownId(items: Countdown[], now: number): string | null {
  let next: Countdown | null = null;
  for (const item of items) {
    if (item.targetAt <= now) continue;
    if (next === null || item.targetAt < next.targetAt) next = item;
  }
  return next?.id ?? null;
}

// 件数が全体に占める割合（%）。四捨五入した整数で、全0件は0。
// 件数は呼び出し側で計算済みのものを渡す（毎秒の再描画で二重に数えないため）。
function calculatePercent(count: number, totalCount: number): number {
  if (totalCount === 0) return 0;
  return Math.round((count / totalCount) * 100);
}

// 終了済み項目が全体に占める割合（%）。
export function finishedCountdownPercent(finishedCount: number, totalCount: number): number {
  return calculatePercent(finishedCount, totalCount);
}

// ピン留め項目が全体に占める割合（%）。
export function pinnedCountdownPercent(pinnedCount: number, totalCount: number): number {
  return calculatePercent(pinnedCount, totalCount);
}

// ピン留め項目の数を数える。
export function countPinnedCountdowns(items: Countdown[]): number {
  return items.reduce((count, item) => (item.pinned ? count + 1 : count), 0);
}

// ピン留め項目だけに絞り込む。元の配列は変更しない。
export function filterPinnedCountdowns(items: Countdown[]): Countdown[] {
  return items.filter((item) => item.pinned);
}

// 期限が現在時刻と同じ年月（ローカル時刻）にある項目数を数える。
// 終了済みかどうかは問わず、今月中の期限はすべて数える。
export function countDueThisMonthCountdowns(items: Countdown[], now: number): number {
  const current = new Date(now);
  const currentYear = current.getFullYear();
  const currentMonth = current.getMonth();
  return items.reduce((count, item) => {
    const target = new Date(item.targetAt);
    return target.getFullYear() === currentYear && target.getMonth() === currentMonth
      ? count + 1
      : count;
  }, 0);
}

// 期限が現在時刻の翌年月（ローカル時刻）にある項目数を数える。
// 12月の翌月は翌年1月。終了済みかどうかは問わず、来月中の期限はすべて数える。
export function countDueNextMonthCountdowns(items: Countdown[], now: number): number {
  const current = new Date(now);
  const startMs = new Date(current.getFullYear(), current.getMonth() + 1, 1).getTime();
  const endMs = new Date(current.getFullYear(), current.getMonth() + 2, 1).getTime();
  return items.reduce(
    (count, item) => (item.targetAt >= startMs && item.targetAt < endMs ? count + 1 : count),
    0,
  );
}

// 色ラベル別の項目数と全体に占める割合（四捨五入した整数%、全0件は0%）を、
// 色ラベルの定義順（なし含む全色）で返す。
export function countCountdownsByColor(
  items: Countdown[],
): { value: CountdownColor; label: string; count: number; percent: number }[] {
  return COUNTDOWN_COLORS.map(({ value, label }) => {
    const count = items.filter((item) => item.color === value).length;
    return { value, label, count, percent: calculatePercent(count, items.length) };
  });
}

// 期限が現在時刻と同じ年（ローカル時刻）にある項目数を数える。
// 終了済みかどうかは問わず、今年中の期限はすべて数える。
export function countDueThisYearCountdowns(items: Countdown[], now: number): number {
  const currentYear = new Date(now).getFullYear();
  const startMs = new Date(currentYear, 0, 1).getTime();
  const endMs = new Date(currentYear + 1, 0, 1).getTime();
  return items.reduce(
    (count, item) => (item.targetAt >= startMs && item.targetAt < endMs ? count + 1 : count),
    0,
  );
}

// 期限が現在時刻の翌年（ローカル時刻）にある項目数を数える。
// 終了済みかどうかは問わず、来年中の期限はすべて数える。
export function countDueNextYearCountdowns(items: Countdown[], now: number): number {
  const nextYear = new Date(now).getFullYear() + 1;
  const startMs = new Date(nextYear, 0, 1).getTime();
  const endMs = new Date(nextYear + 1, 0, 1).getTime();
  return items.reduce(
    (count, item) => (item.targetAt >= startMs && item.targetAt < endMs ? count + 1 : count),
    0,
  );
}

// 未終了項目（期限ちょうど・超過を除く）の平均残り日数。
// 各項目の残りは実時間差を日換算した値（切り上げしない）で平均し、
// 未終了項目がなければ null を返す。
export function averageRemainingDays(items: Countdown[], now: number): number | null {
  const remaining = items.filter((item) => item.targetAt > now);
  if (remaining.length === 0) return null;
  const totalDays = remaining.reduce((sum, item) => sum + (item.targetAt - now) / DAY_MS, 0);
  return totalDays / remaining.length;
}

// 期限が今週（月曜始まり、ローカル時刻）にある項目数を数える。
// 月曜0:00以上・翌月曜0:00未満を今週とし、日曜はその週の最終日。
// 終了済みかどうかは問わず、今週中の期限はすべて数える。
export function countDueThisWeekCountdowns(items: Countdown[], now: number): number {
  const current = new Date(now);
  const day = current.getDay(); // 0=日曜
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const startMs = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate() + diffToMonday,
  ).getTime();
  const endDate = new Date(startMs);
  const endMs = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate() + 7,
  ).getTime();
  return items.reduce(
    (count, item) => (item.targetAt >= startMs && item.targetAt < endMs ? count + 1 : count),
    0,
  );
}
