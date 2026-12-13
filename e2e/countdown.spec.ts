import { expect, test } from '@playwright/test';

test('タイトルが表示される', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'カウントダウンタイマー' })).toBeVisible();
});

test('カウントダウンを追加して削除できる', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('タイトル').fill('発売日');
  await page.getByLabel('目標日時').fill('2099-01-01T00:00');
  await page.getByRole('button', { name: '追加' }).click();
  await expect(page.getByText('発売日')).toBeVisible();
  await expect(page.getByText(/あと\d+日/)).toBeVisible();
  // 再読み込みしても復元される
  await page.reload();
  await expect(page.getByText('発売日')).toBeVisible();
  await page.getByRole('button', { name: '発売日を削除' }).click();
  await expect(page.getByText('発売日')).toHaveCount(0);
});
