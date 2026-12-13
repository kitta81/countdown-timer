import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { formatRemaining, formatTarget, remainingTime } from '../domain/logic';
import type { Countdown } from '../domain/types';

interface Props {
  item: Countdown;
  now: number;
  onRemove: (id: string) => void;
}

export function CountdownCard({ item, now, onRemove }: Props) {
  const remaining = remainingTime(item.targetAt, now);
  return (
    <Card withBorder padding="lg" radius="md">
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Title order={3}>{item.title}</Title>
          {remaining.finished && <Badge color="gray">終了</Badge>}
        </Group>
        <Text size="xl" fw={700} aria-live="off">
          {formatRemaining(remaining)}
        </Text>
        <Group justify="space-between" align="center">
          <Text size="sm" c="dimmed">
            目標: {formatTarget(item.targetAt)}
          </Text>
          <Button
            variant="subtle"
            color="red"
            size="compact-sm"
            aria-label={`${item.title}を削除`}
            onClick={() => onRemove(item.id)}
          >
            削除
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
