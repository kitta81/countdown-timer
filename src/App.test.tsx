import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { COUNTDOWNS_KEY } from './domain/storage';

function seed(items: { id: string; title: string; targetAt: number }[]) {
  localStorage.setItem(COUNTDOWNS_KEY, JSON.stringify({ version: 1, items }));
}

beforeEach(() => {
  localStorage.clear();
});

describe('App', () => {
  it('空のときは案内を表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'カウントダウンタイマー' })).toBeInTheDocument();
    expect(screen.getByText(/まだありません/)).toBeInTheDocument();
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

  it('削除ボタンでカウントダウンを消せる', async () => {
    const user = userEvent.setup();
    seed([{ id: 'a', title: '発売日', targetAt: Date.now() + 86_400_000 }]);
    render(<App />);
    await user.click(screen.getByRole('button', { name: '発売日を削除' }));
    expect(screen.queryByText('発売日')).not.toBeInTheDocument();
    expect(screen.getByText(/まだありません/)).toBeInTheDocument();
  });
});
