import {
  Button,
  Container,
  Group,
  MantineProvider,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { CountdownCard } from './components/CountdownCard';
import { CountdownForm } from './components/CountdownForm';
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
  filterPinnedCountdowns,
  finishedCountdownPercent,
  pinnedCountdownPercent,
  nextCountdownId,
  removeCountdown,
  removeFinishedCountdowns,
  sortCountdowns,
  toggleCountdownPin,
  updateCountdownMemo,
} from './domain/logic';
import { loadCountdowns, saveCountdowns } from './domain/storage';
import type { Countdown, CountdownColor, DisplayUnit } from './domain/types';

export default function App() {
  const [items, setItems] = useState<Countdown[]>(() => loadCountdowns());
  const [now, setNow] = useState(() => Date.now());
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('standard');
  const [searchQuery, setSearchQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    saveCountdowns(items);
  }, [items]);

  const handleAdd = (title: string, targetAt: number, memo: string, color: CountdownColor) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setItems((prev) => addCountdown(prev, { id, title, targetAt, memo, pinned: false, color }));
  };

  const handleUpdateMemo = (id: string, memo: string) => {
    setItems((prev) => updateCountdownMemo(prev, id, memo));
  };

  const handleDuplicate = (id: string) => {
    const newId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setItems((prev) => duplicateCountdown(prev, id, newId));
  };

  const handleTogglePin = (id: string) => {
    setItems((prev) => toggleCountdownPin(prev, id));
  };

  const handleRemove = (id: string) => {
    setItems((prev) => removeCountdown(prev, id));
  };

  const handleRemoveFinished = () => {
    setItems((prev) => removeFinishedCountdowns(prev, now));
  };

  const finishedCount = countFinishedCountdowns(items, now);
  const pinnedCount = countPinnedCountdowns(items);
  const dueThisMonthCount = countDueThisMonthCountdowns(items, now);
  const dueThisWeekCount = countDueThisWeekCountdowns(items, now);
  const dueNextMonthCount = countDueNextMonthCountdowns(items, now);
  const dueThisYearCount = countDueThisYearCountdowns(items, now);
  const dueNextYearCount = countDueNextYearCountdowns(items, now);
  const averageRemaining = averageRemainingDays(items, now);
  const colorCounts = countCountdownsByColor(items);
  const nextId = nextCountdownId(items, now);
  const searched = filterCountdowns(items, searchQuery);
  const filtered = pinnedOnly ? filterPinnedCountdowns(searched) : searched;
  const visible = sortCountdowns(filtered, now);

  return (
    <MantineProvider defaultColorScheme="auto">
      <Container size="sm" py="xl">
        <Stack gap="lg">
          <div>
            <Title order={1}>カウントダウンタイマー</Title>
            <Text c="dimmed">目標日時までの残り時間をリアルタイムで表示します。</Text>
          </div>
          <CountdownForm onAdd={handleAdd} />
          <Stack gap="xs">
            <TextInput
              type="search"
              aria-label="項目を検索"
              placeholder="タイトル・メモで検索"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.currentTarget.value)}
            />
            <Switch
              label="ピン留め項目のみ表示"
              checked={pinnedOnly}
              onChange={(event) => setPinnedOnly(event.currentTarget.checked)}
            />
          </Stack>
          <Group justify="space-between" align="center">
            <Text size="sm" c="dimmed">
              表示単位
            </Text>
            <SegmentedControl
              aria-label="表示単位"
              size="sm"
              value={displayUnit}
              onChange={(value) => setDisplayUnit(value as DisplayUnit)}
              data={[
                { label: '標準', value: 'standard' },
                { label: '日', value: 'days' },
                { label: '時間', value: 'hours' },
                { label: '分', value: 'minutes' },
                { label: '秒', value: 'seconds' },
              ]}
            />
          </Group>
          <Group justify="space-between" align="center">
            <Stack gap={0}>
              <Text size="sm" c="dimmed">
                終了済み: {finishedCount}件（全{items.length}件・
                {finishedCountdownPercent(finishedCount, items.length)}%）
              </Text>
              <Text size="sm" c="dimmed">
                ピン留め: {pinnedCount}件（全{items.length}件・
                {pinnedCountdownPercent(pinnedCount, items.length)}%）
              </Text>
              <Text size="sm" c="dimmed">
                今週期限: {dueThisWeekCount}件
              </Text>
              <Text size="sm" c="dimmed">
                今月期限: {dueThisMonthCount}件
              </Text>
              <Text size="sm" c="dimmed">
                来月期限: {dueNextMonthCount}件
              </Text>
              <Text size="sm" c="dimmed">
                今年期限: {dueThisYearCount}件
              </Text>
              <Text size="sm" c="dimmed">
                来年期限: {dueNextYearCount}件
              </Text>
              <Text size="sm" c="dimmed">
                平均残り:{' '}
                {averageRemaining === null ? '-' : `${Number(averageRemaining.toFixed(1))}日`}
              </Text>
              <Text size="sm" c="dimmed">
                色ラベル別:{' '}
                {colorCounts.map((c) => `${c.label}${c.count}件（${c.percent}%）`).join('・')}
              </Text>
            </Stack>
            <Button
              variant="outline"
              color="red"
              size="sm"
              disabled={finishedCount === 0}
              onClick={handleRemoveFinished}
              aria-label={`終了した項目を一括削除${finishedCount > 0 ? `、${finishedCount}件` : ''}`}
            >
              終了した項目を一括削除{finishedCount > 0 ? `（${finishedCount}件）` : ''}
            </Button>
          </Group>
          {items.length === 0 ? (
            <Text c="dimmed">
              カウントダウンはまだありません。上のフォームから追加してください。
            </Text>
          ) : visible.length === 0 ? (
            <Text c="dimmed">表示条件に合う項目はありません。</Text>
          ) : (
            <Stack gap="md">
              {visible.map((item) => (
                <CountdownCard
                  key={item.id}
                  item={item}
                  now={now}
                  displayUnit={displayUnit}
                  isNext={item.id === nextId}
                  onRemove={handleRemove}
                  onDuplicate={handleDuplicate}
                  onUpdateMemo={handleUpdateMemo}
                  onTogglePin={handleTogglePin}
                />
              ))}
            </Stack>
          )}
        </Stack>
      </Container>
    </MantineProvider>
  );
}
