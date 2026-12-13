import { Container, MantineProvider, Stack, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import { CountdownCard } from './components/CountdownCard';
import { CountdownForm } from './components/CountdownForm';
import { addCountdown, removeCountdown, sortCountdowns } from './domain/logic';
import { loadCountdowns, saveCountdowns } from './domain/storage';
import type { Countdown } from './domain/types';

export default function App() {
  const [items, setItems] = useState<Countdown[]>(() => loadCountdowns());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    saveCountdowns(items);
  }, [items]);

  const handleAdd = (title: string, targetAt: number) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setItems((prev) => addCountdown(prev, { id, title, targetAt }));
  };

  const handleRemove = (id: string) => {
    setItems((prev) => removeCountdown(prev, id));
  };

  const sorted = sortCountdowns(items, now);

  return (
    <MantineProvider defaultColorScheme="auto">
      <Container size="sm" py="xl">
        <Stack gap="lg">
          <div>
            <Title order={1}>カウントダウンタイマー</Title>
            <Text c="dimmed">目標日時までの残り時間をリアルタイムで表示します。</Text>
          </div>
          <CountdownForm onAdd={handleAdd} />
          {sorted.length === 0 ? (
            <Text c="dimmed">
              カウントダウンはまだありません。上のフォームから追加してください。
            </Text>
          ) : (
            <Stack gap="md">
              {sorted.map((item) => (
                <CountdownCard key={item.id} item={item} now={now} onRemove={handleRemove} />
              ))}
            </Stack>
          )}
        </Stack>
      </Container>
    </MantineProvider>
  );
}
