import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { useClipboard } from '@mantine/hooks';
import {
  formatCopyText,
  formatRemaining,
  formatTarget,
  remainingTime,
  urgencyLevel,
} from '../domain/logic';
import type { Countdown, UrgencyLevel } from '../domain/types';

interface Props {
  item: Countdown;
  now: number;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
}

// 期限の近さに応じた強調。normal / finished は強調しない。
const URGENCY_STYLE: Partial<
  Record<UrgencyLevel, { badge: string; color: string; borderColor: string }>
> = {
  imminent: { badge: 'まもなく', color: 'red', borderColor: 'var(--mantine-color-red-6)' },
  soon: { badge: '24時間以内', color: 'orange', borderColor: 'var(--mantine-color-orange-6)' },
};

export function CountdownCard({ item, now, onRemove, onDuplicate }: Props) {
  const remaining = remainingTime(item.targetAt, now);
  const urgency = URGENCY_STYLE[urgencyLevel(item.targetAt, now)];
  const clipboard = useClipboard();
  return (
    <Card
      withBorder
      padding="lg"
      radius="md"
      style={urgency ? { borderColor: urgency.borderColor } : undefined}
    >
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Title order={3}>{item.title}</Title>
          {remaining.finished && <Badge color="gray">終了</Badge>}
          {urgency && <Badge color={urgency.color}>{urgency.badge}</Badge>}
        </Group>
        <Text size="xl" fw={700} c={urgency?.color} aria-live="off">
          {formatRemaining(remaining)}
        </Text>
        <Group justify="space-between" align="center">
          <Text size="sm" c="dimmed">
            目標: {formatTarget(item.targetAt)}
          </Text>
          <Group gap="xs">
            <Button
              variant="subtle"
              size="compact-sm"
              aria-label={
                clipboard.copied
                  ? `${item.title}の残り日数をコピーしました`
                  : `${item.title}の残り日数をコピー`
              }
              onClick={() => clipboard.copy(formatCopyText(item, now))}
            >
              {clipboard.copied ? 'コピーしました' : 'コピー'}
            </Button>
            <Button
              variant="subtle"
              size="compact-sm"
              aria-label={`${item.title}を複製`}
              onClick={() => onDuplicate(item.id)}
            >
              複製
            </Button>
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
        </Group>
        {clipboard.error && (
          <Text size="sm" c="red" role="alert">
            コピーできませんでした
          </Text>
        )}
      </Stack>
    </Card>
  );
}
