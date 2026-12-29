import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { COUNTDOWNS_KEY } from './domain/storage';

function seed(items: { id: string; title: string; targetAt: number; memo?: string }[]) {
  localStorage.setItem(
    COUNTDOWNS_KEY,
    JSON.stringify({ version: 2, items: items.map((item) => ({ memo: '', ...item })) }),
  );
}

beforeEach(() => {
  localStorage.clear();
});

// clipboard のモックはテスト後に元の状態へ戻し、他のテストへ影響させない
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function stubClipboard(writeText: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
}

afterEach(() => {
  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

describe('App', () => {
  it('空のときは案内を表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'カウントダウンタイマー' })).toBeInTheDocument();
    expect(screen.getByText(/まだありません/)).toBeInTheDocument();
  });

  it('表示単位を切り替えると残り時間の表示が変わる', async () => {
    const user = userEvent.setup();
    seed([{ id: 'future', title: '発売日', targetAt: Date.now() + 36 * 3600 * 1000 }]);
    render(<App />);
    expect(screen.getByText(/あと1日 1[12]時間/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '時間' }));
    expect(screen.getByText(/あと3[56]時間$/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '標準' }));
    expect(screen.getByText(/あと1日/)).toBeInTheDocument();
  });

  it('保存済みのカウントダウンを復元し、残り時間と終了を表示する', () => {
    const now = Date.now();
    seed([
      { id: 'past', title: '過ぎた予定', targetAt: now - 60_000 },
      { id: 'future', title: '発売日', targetAt: now + 2 * 24 * 3600 * 1000 },
    ]);
    render(<App />);
    expect(screen.getByText('発売日')).toBeInTheDocument();
    expect(screen.getByText(/あと[12]日/)).toBeInTheDocument();
    expect(screen.getByText('過ぎた予定')).toBeInTheDocument();
    expect(screen.getAllByText('終了').length).toBeGreaterThan(0);
  });

  it('期限が近い項目には強調バッジを表示する', () => {
    const now = Date.now();
    seed([
      { id: 'imminent', title: 'まもなくの予定', targetAt: now + 30 * 60 * 1000 },
      { id: 'soon', title: '今日の予定', targetAt: now + 12 * 3600 * 1000 },
      { id: 'far', title: '来週の予定', targetAt: now + 7 * 24 * 3600 * 1000 },
      { id: 'past', title: '過ぎた予定', targetAt: now - 60_000 },
    ]);
    render(<App />);
    expect(screen.getByText('まもなく')).toBeInTheDocument();
    expect(screen.getByText('24時間以内')).toBeInTheDocument();
    // 遠い予定と終了した予定には強調バッジを付けない
    expect(screen.getAllByText('まもなく')).toHaveLength(1);
    expect(screen.getAllByText('24時間以内')).toHaveLength(1);
  });

  it('フォームから追加でき、localStorageに保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '旅行');
    fireEvent.change(screen.getByLabelText('目標日時'), {
      target: { value: '2099-01-01T00:00' },
    });
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('旅行')).toBeInTheDocument();
    expect(screen.getByText(/あと\d+日/)).toBeInTheDocument();
    const raw = localStorage.getItem(COUNTDOWNS_KEY);
    expect(raw).toContain('旅行');
    // フォームはクリアされる
    expect(screen.getByLabelText('タイトル')).toHaveValue('');
  });

  it('未入力で追加するとエラーを表示し、追加しない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByRole('alert')).toHaveTextContent('タイトルと目標日時を入力してください');
    expect(screen.getByText(/まだありません/)).toBeInTheDocument();
  });

  it('終了した項目だけを一括削除でき、保存にも反映される', async () => {
    const user = userEvent.setup();
    const now = Date.now();
    seed([
      { id: 'past1', title: '終わった予定1', targetAt: now - 120_000 },
      { id: 'future', title: '発売日', targetAt: now + 86_400_000 },
      { id: 'past2', title: '終わった予定2', targetAt: now - 60_000 },
    ]);
    render(<App />);
    const button = screen.getByRole('button', { name: '終了した項目を一括削除、2件' });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(screen.queryByText('終わった予定1')).not.toBeInTheDocument();
    expect(screen.queryByText('終わった予定2')).not.toBeInTheDocument();
    expect(screen.getByText('発売日')).toBeInTheDocument();
    expect(button).toBeDisabled();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      items: { id: string }[];
    };
    expect(saved.items.map((item) => item.id)).toEqual(['future']);
  });

  it('終了した項目がないときは一括削除ボタンが無効化されている', () => {
    seed([{ id: 'future', title: '発売日', targetAt: Date.now() + 86_400_000 }]);
    render(<App />);
    expect(screen.getByRole('button', { name: '終了した項目を一括削除' })).toBeDisabled();
  });

  it('項目が0件のときも一括削除ボタンが無効化されている', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '終了した項目を一括削除' })).toBeDisabled();
  });

  it('コピーボタンで残り時間のテキストをコピーし、成功を表示する', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 2 * 86_400_000 }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日の残り時間をコピー' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('発売日: あと');
    expect(writeText.mock.calls[0][0]).toContain('日');
    expect(await screen.findByText('コピーしました')).toBeVisible();
  });

  it('コピーに失敗したら失敗を表示する', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    stubClipboard(writeText);
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() - 60_000 }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日の残り時間をコピー' }));
    expect(await screen.findByText('コピーできませんでした')).toBeVisible();
  });

  it('複製ボタンで「のコピー」が同じ目標日時で追加され、保存される', async () => {
    const user = userEvent.setup();
    const targetAt = Date.now() + 86_400_000;
    seed([{ id: 'a', title: '発売日', targetAt }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日を複製' }));
    expect(screen.getByText('発売日のコピー')).toBeInTheDocument();
    expect(screen.getByText('発売日')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      version: number;
      items: { id: string; title: string; targetAt: number }[];
    };
    expect(saved.version).toBe(4);
    expect(saved.items).toHaveLength(2);
    expect(saved.items[1].title).toBe('発売日のコピー');
    expect(saved.items[1].targetAt).toBe(targetAt);
    expect(saved.items[1].id).not.toBe('a');
  });

  it('削除ボタンでカウントダウンを消せる', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000 }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日を削除' }));
    expect(screen.queryByText('発売日')).not.toBeInTheDocument();
    expect(screen.getByText(/まだありません/)).toBeInTheDocument();
  });

  it('メモ付きで追加でき、カードに表示され、保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '旅行');
    fireEvent.change(screen.getByLabelText('目標日時'), {
      target: { value: '2099-01-01T00:00' },
    });
    await user.type(screen.getByLabelText('メモ（任意）'), '持ち物: 水筒');
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('持ち物: 水筒')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      version: number;
      items: { memo: string }[];
    };
    expect(saved.version).toBe(4);
    expect(saved.items[0].memo).toBe('持ち物: 水筒');
    expect(screen.getByLabelText('メモ（任意）')).toHaveValue('');
  });

  it('色ラベルを選んで追加でき、カードに表示され、保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '旅行');
    fireEvent.change(screen.getByLabelText('目標日時'), {
      target: { value: '2099-01-01T00:00' },
    });
    await user.click(screen.getByRole('combobox', { name: '色ラベル' }));
    const option = screen
      .getAllByRole('option', { hidden: true })
      .find((el) => el.textContent === '青');
    if (!option) throw new Error('青の選択肢が見つかりません');
    fireEvent.click(option);
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('青ラベル')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      version: number;
      items: { color: string }[];
    };
    expect(saved.version).toBe(4);
    expect(saved.items[0].color).toBe('blue');
  });

  it('色ラベルなしで追加するとラベルは表示されない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('タイトル'), '旅行');
    fireEvent.change(screen.getByLabelText('目標日時'), {
      target: { value: '2099-01-01T00:00' },
    });
    await user.click(screen.getByRole('button', { name: '追加' }));
    expect(screen.getByText('旅行')).toBeInTheDocument();
    expect(screen.queryByText(/^(青|緑|黄|赤|紫)ラベル$/)).not.toBeInTheDocument();
  });

  it('保存済みのメモを復元して表示する', () => {
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000, memo: '開場は9時' }]);
    render(<App />);
    expect(screen.getByText('開場は9時')).toBeInTheDocument();
  });

  it('カード上でメモを編集して保存でき、保存にも反映される', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000, memo: '旧メモ' }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日のメモを編集' }));
    const field = screen.getByLabelText('発売日のメモ');
    expect(field).toHaveValue('旧メモ');
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, '新しいメモ');
    await user.click(screen.getByRole('button', { name: '発売日のメモを保存' }));
    expect(screen.getByText('新しいメモ')).toBeInTheDocument();
    expect(screen.queryByText('旧メモ')).not.toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      items: { memo: string }[];
    };
    expect(saved.items[0].memo).toBe('新しいメモ');
  });

  it('メモ編集をキャンセルすると変わらない', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000, memo: '元のメモ' }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日のメモを編集' }));
    await user.type(screen.getByLabelText('発売日のメモ'), '追記');
    await user.click(screen.getByRole('button', { name: '発売日のメモ編集をキャンセル' }));
    expect(screen.getByText('元のメモ')).toBeInTheDocument();
  });

  it('メモのない項目に追加でき、空にして保存すると消える', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000 }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日にメモを追加' }));
    await user.type(screen.getByLabelText('発売日のメモ'), 'あとで足したメモ');
    await user.click(screen.getByRole('button', { name: '発売日のメモを保存' }));
    expect(screen.getByText('あとで足したメモ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '発売日のメモを編集' }));
    await user.clear(screen.getByLabelText('発売日のメモ'));
    await user.click(screen.getByRole('button', { name: '発売日のメモを保存' }));
    expect(screen.queryByText('あとで足したメモ')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '発売日にメモを追加' })).toBeInTheDocument();
  });
  it('ピン留めすると先頭に固定され、保存され、解除できる', async () => {
    const user = userEvent.setup();
    const now = Date.now();
    seed([
      { id: 'near', title: '近い予定', targetAt: now + 86_400_000 },
      { id: 'far', title: '遠い予定', targetAt: now + 30 * 86_400_000 },
    ]);
    render(<App />);
    const pinButton = screen.getByRole('button', { name: '遠い予定をピン留め' });
    expect(pinButton).toHaveAttribute('aria-pressed', 'false');
    await user.click(pinButton);
    expect(screen.getByRole('button', { name: '遠い予定をピン留め' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['遠い予定', '近い予定']);
    expect(screen.getByText('ピン留め中')).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(COUNTDOWNS_KEY) ?? '{}') as {
      version: number;
      items: { id: string; pinned: boolean }[];
    };
    expect(saved.version).toBe(4);
    expect(saved.items.find((i) => i.id === 'far')?.pinned).toBe(true);
    await user.click(pinButton);
    expect(pinButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('ピン留め中')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      '近い予定',
      '遠い予定',
    ]);
  });

  it('検索欄でタイトル・メモにより項目を絞り込める', async () => {
    const user = userEvent.setup();
    const now = Date.now();
    seed([
      { id: 'a', title: '発売日', targetAt: now + 86400000, memo: 'ライブのチケット' },
      { id: 'b', title: '会議', targetAt: now + 2 * 86400000, memo: '資料を準備' },
    ]);
    render(<App />);
    const search = screen.getByRole('searchbox', { name: '項目を検索' });
    await user.type(search, 'ライブ');
    expect(screen.getByText('発売日')).toBeInTheDocument();
    expect(screen.queryByText('会議')).not.toBeInTheDocument();
    await user.clear(search);
    expect(screen.getByText('会議')).toBeInTheDocument();
    await user.type(search, '存在しない言葉');
    expect(screen.getByText(/表示条件に合う項目はありません/)).toBeInTheDocument();
    expect(screen.queryByText('発売日')).not.toBeInTheDocument();
  });

  it('終了済み項目の件数を全件数とあわせて常時表示する', () => {
    const now = Date.now();
    seed([
      { id: 'past1', title: '過ぎた予定1', targetAt: now - 60000 },
      { id: 'past2', title: '過ぎた予定2', targetAt: now - 120000 },
      { id: 'future', title: '発売日', targetAt: now + 86400000 },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('終了済み: 2件（全3件・67%）')).toBeInTheDocument();
    unmount();
    seed([{ id: 'future', title: '発売日', targetAt: now + 86400000 }]);
    render(<App />);
    expect(screen.getByText('終了済み: 0件（全1件・0%）')).toBeInTheDocument();
  });

  it('ピン留め項目のみ表示に切り替えられ、検索とも併用できる', async () => {
    const user = userEvent.setup();
    const now = Date.now();
    const full = (id: string, title: string, pinned: boolean, memo = '') => ({
      id,
      title,
      targetAt: now + 86400000,
      memo,
      pinned,
      color: 'none',
    });
    localStorage.setItem(
      COUNTDOWNS_KEY,
      JSON.stringify({
        version: 4,
        items: [
          full('a', '発売日', true, 'ライブ'),
          full('b', '会議', false),
          full('c', '旅行', true),
        ],
      }),
    );
    render(<App />);
    const toggle = screen.getByRole('switch', { name: 'ピン留め項目のみ表示' });
    await user.click(toggle);
    expect(screen.getByText('発売日')).toBeInTheDocument();
    expect(screen.getByText('旅行')).toBeInTheDocument();
    expect(screen.queryByText('会議')).not.toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: '項目を検索' }), 'ライブ');
    expect(screen.getByText('発売日')).toBeInTheDocument();
    expect(screen.queryByText('旅行')).not.toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: '項目を検索' }));
    await user.click(toggle);
    expect(screen.getByText('会議')).toBeInTheDocument();
  });

  it('次に期限が来る項目にだけバッジを表示する', () => {
    const now = Date.now();
    seed([
      { id: 'past', title: '過ぎた予定', targetAt: now - 60000 },
      { id: 'far', title: '来月の予定', targetAt: now + 30 * 86400000 },
      { id: 'near', title: '来週の予定', targetAt: now + 7 * 86400000 },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getAllByText('次に期限')).toHaveLength(1);
    const nearCard = screen.getByText('来週の予定').closest('.mantine-Card-root');
    expect(nearCard).toHaveTextContent('次に期限');
    const farCard = screen.getByText('来月の予定').closest('.mantine-Card-root');
    expect(farCard).not.toHaveTextContent('次に期限');
    unmount();
    seed([{ id: 'past', title: '過ぎた予定', targetAt: now - 60000 }]);
    render(<App />);
    expect(screen.queryByText('次に期限')).not.toBeInTheDocument();
  });

  it('ピン留め項目数と割合を常時表示する', () => {
    const now = Date.now();
    const full = (id: string, title: string, pinned: boolean) => ({
      id,
      title,
      targetAt: now + 86400000,
      memo: '',
      pinned,
      color: 'none',
    });
    localStorage.setItem(
      COUNTDOWNS_KEY,
      JSON.stringify({
        version: 4,
        items: [full('a', '発売日', true), full('b', '会議', false), full('c', '旅行', true)],
      }),
    );
    const { unmount } = render(<App />);
    expect(screen.getByText('ピン留め: 2件（全3件・67%）')).toBeInTheDocument();
    unmount();
    seed([{ id: 'a', title: '発売日', targetAt: now + 86400000 }]);
    render(<App />);
    expect(screen.getByText('ピン留め: 0件（全1件・0%）')).toBeInTheDocument();
  });

  it('ピン留めがない状態でピン留めのみ表示にすると該当なしと出る', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86400000 }]);
    render(<App />);
    await user.click(screen.getByRole('switch', { name: 'ピン留め項目のみ表示' }));
    expect(screen.getByText(/表示条件に合う項目はありません/)).toBeInTheDocument();
    expect(screen.queryByText('発売日')).not.toBeInTheDocument();
  });

  it('期限が今月の項目数を常時表示する', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));
    const thisMonth = new Date(2026, 11, 15).getTime();
    const nextMonth = new Date(2027, 0, 15).getTime();
    seed([
      { id: 'a', title: '今月の予定', targetAt: thisMonth },
      { id: 'b', title: '今月の予定2', targetAt: thisMonth },
      { id: 'c', title: '来月の予定', targetAt: nextMonth },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('今月期限: 2件')).toBeInTheDocument();
    expect(screen.getByText('来月期限: 1件')).toBeInTheDocument();
    unmount();
    seed([{ id: 'c', title: '来月の予定', targetAt: nextMonth }]);
    render(<App />);
    expect(screen.getByText('今月期限: 0件')).toBeInTheDocument();
    expect(screen.getByText('来月期限: 1件')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('期限が今年の項目数を常時表示する', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));
    seed([
      { id: 'a', title: '今年の予定', targetAt: new Date(2026, 0, 10).getTime() },
      { id: 'b', title: '今年の予定2', targetAt: new Date(2026, 11, 20).getTime() },
      { id: 'c', title: '来年の予定', targetAt: new Date(2027, 0, 15).getTime() },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('今年期限: 2件')).toBeInTheDocument();
    unmount();
    seed([{ id: 'c', title: '来年の予定', targetAt: new Date(2027, 0, 15).getTime() }]);
    render(<App />);
    expect(screen.getByText('今年期限: 0件')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('未終了項目の平均残り日数を常時表示する', () => {
    vi.useFakeTimers();
    const base = new Date(2026, 11, 15, 12, 0, 0);
    vi.setSystemTime(base);
    const DAY = 86400000;
    seed([
      { id: 'a', title: '明日', targetAt: base.getTime() + DAY },
      { id: 'b', title: '明後日', targetAt: base.getTime() + 2 * DAY },
      { id: 'c', title: '過ぎた予定', targetAt: base.getTime() - DAY },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('平均残り: 1.5日')).toBeInTheDocument();
    unmount();
    seed([{ id: 'c', title: '過ぎた予定', targetAt: base.getTime() - DAY }]);
    render(<App />);
    expect(screen.getByText('平均残り: -')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('期限が今週の項目数を常時表示する', () => {
    vi.useFakeTimers();
    // 2026-12-30 は水曜。今週は 12/28（月）〜 2027-01-03（日）
    vi.setSystemTime(new Date(2026, 11, 30, 12, 0, 0));
    seed([
      { id: 'a', title: '今週の予定', targetAt: new Date(2026, 11, 28, 10, 0, 0).getTime() },
      { id: 'b', title: '今週の予定2', targetAt: new Date(2027, 0, 3, 10, 0, 0).getTime() },
      { id: 'c', title: '来週の予定', targetAt: new Date(2027, 0, 4, 10, 0, 0).getTime() },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('今週期限: 2件')).toBeInTheDocument();
    unmount();
    seed([{ id: 'c', title: '来週の予定', targetAt: new Date(2027, 0, 4, 10, 0, 0).getTime() }]);
    render(<App />);
    expect(screen.getByText('今週期限: 0件')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('期限が来年の項目数を常時表示する', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));
    seed([
      { id: 'a', title: '今年の予定', targetAt: new Date(2026, 11, 20).getTime() },
      { id: 'b', title: '来年の予定', targetAt: new Date(2027, 0, 15).getTime() },
      { id: 'c', title: '来年の予定2', targetAt: new Date(2027, 11, 31).getTime() },
      { id: 'd', title: '再来年の予定', targetAt: new Date(2028, 0, 1).getTime() },
    ]);
    const { unmount } = render(<App />);
    expect(screen.getByText('来年期限: 2件')).toBeInTheDocument();
    unmount();
    seed([{ id: 'a', title: '今年の予定', targetAt: new Date(2026, 11, 20).getTime() }]);
    render(<App />);
    expect(screen.getByText('来年期限: 0件')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('色ラベル別の項目数と割合を常時表示する', () => {
    const now = Date.now();
    const full = (id: string, title: string, color: string) => ({
      id,
      title,
      targetAt: now + 86400000,
      memo: '',
      pinned: false,
      color,
    });
    localStorage.setItem(
      COUNTDOWNS_KEY,
      JSON.stringify({
        version: 4,
        items: [full('a', '発売日', 'blue'), full('b', '会議', 'none'), full('c', '旅行', 'blue')],
      }),
    );
    const { unmount } = render(<App />);
    expect(
      screen.getByText(
        '色ラベル別: なし1件（33%）・青2件（67%）・緑0件（0%）・黄0件（0%）・赤0件（0%）・紫0件（0%）',
      ),
    ).toBeInTheDocument();
    unmount();
    seed([{ id: 'a', title: '発売日', targetAt: now + 86400000 }]);
    render(<App />);
    expect(
      screen.getByText(
        '色ラベル別: なし1件（100%）・青0件（0%）・緑0件（0%）・黄0件（0%）・赤0件（0%）・紫0件（0%）',
      ),
    ).toBeInTheDocument();
  });
});
