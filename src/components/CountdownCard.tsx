import { Badge, Button, Card, Group, Stack, Text, Textarea, Title } from '@mantine/core';
import { useState } from 'react';
import { useClipboard } from '@mantine/hooks';
import {
  COUNTDOWN_COLORS,
  formatCopyText,
  formatRemaining,
  formatTarget,
  remainingTime,
  urgencyLevel,
} from '../domain/logic';
import type { Countdown, DisplayUnit, UrgencyLevel } from '../domain/types';

interface Props {
  item: Countdown;
  now: number;
  displayUnit: DisplayUnit;
  isNext: boolean;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onUpdateMemo: (id: string, memo: string) => void;
  onTogglePin: (id: string) => void;
}

// 期限の近さに応じた強調。normal / finished は強調しない。
const URGENCY_STYLE: Partial<
  Record<UrgencyLevel, { badge: string; color: string; borderColor: string }>
> = {
  imminent: { badge: 'まもなく', color: 'red', borderColor: 'var(--mantine-color-red-6)' },
  soon: { badge: '24時間以内', color: 'orange', borderColor: 'var(--mantine-color-orange-6)' },
};

export function CountdownCard({
  item,
  now,
  displayUnit,
  isNext,
  onRemove,
  onDuplicate,
  onUpdateMemo,
  onTogglePin,
}: Props) {
  const [editingMemo, setEditingMemo] = useState(false);
  const [memoDraft, setMemoDraft] = useState('');
  const remaining = remainingTime(item.targetAt, now);
  const urgency = URGENCY_STYLE[urgencyLevel(item.targetAt, now)];
  const clipboard = useClipboard();
  const colorLabel = COUNTDOWN_COLORS.find((c) => c.value === item.color)?.label;
  return (
    <Card
      withBorder
      padding="lg"
      radius="md"
      style={
        urgency
          ? { borderColor: urgency.borderColor }
          : isNext
            ? { borderColor: 'var(--mantine-color-teal-6)' }
            : undefined
      }
    >
      <Stack gap="xs">
        <Group justify="space-between" align="flex-start">
          <Title order={3}>{item.title}</Title>
          {item.color !== 'none' && colorLabel && (
            <Badge color={item.color}>{colorLabel}ラベル</Badge>
          )}
          {item.pinned && <Badge color="yellow">ピン留め中</Badge>}
          {remaining.finished && <Badge color="gray">終了</Badge>}
          {urgency && <Badge color={urgency.color}>{urgency.badge}</Badge>}
          {isNext && <Badge color="teal">次に期限</Badge>}
        </Group>
        <Text size="xl" fw={700} c={urgency?.color} aria-live="off">
          {formatRemaining(remaining, displayUnit)}
        </Text>
        {editingMemo ? (
          <Stack gap="xs">
            <Textarea
              label={`${item.title}のメモ`}
              placeholder="メモを入力（空で削除）"
              autosize
              autoFocus
              minRows={1}
              value={memoDraft}
              onChange={(event) => setMemoDraft(event.currentTarget.value)}
            />
            <Group gap="xs">
              <Button
                size="compact-sm"
                aria-label={`${item.title}のメモを保存`}
                onClick={() => {
                  onUpdateMemo(item.id, memoDraft);
                  setEditingMemo(false);
                }}
              >
                保存
              </Button>
              <Button
                variant="subtle"
                size="compact-sm"
                aria-label={`${item.title}のメモ編集をキャンセル`}
                onClick={() => setEditingMemo(false)}
              >
                キャンセル
              </Button>
            </Group>
          </Stack>
        ) : (
          item.memo !== '' && (
            <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
              {item.memo}
            </Text>
          )
        )}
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
                  ? `${item.title}の残り時間をコピーしました`
                  : `${item.title}の残り時間をコピー`
              }
              onClick={() => clipboard.copy(formatCopyText(item, now, displayUnit))}
            >
              {clipboard.copied ? 'コピーしました' : 'コピー'}
            </Button>
            {!editingMemo && (
              <Button
                variant="subtle"
                size="compact-sm"
                aria-label={
                  item.memo !== '' ? `${item.title}のメモを編集` : `${item.title}にメモを追加`
                }
                onClick={() => {
                  setMemoDraft(item.memo);
                  setEditingMemo(true);
                }}
              >
                {item.memo !== '' ? 'メモを編集' : 'メモを追加'}
              </Button>
            )}
            <Button
              variant="subtle"
              size="compact-sm"
              aria-pressed={item.pinned}
              aria-label={`${item.title}をピン留め`}
              onClick={() => onTogglePin(item.id)}
            >
              ピン留め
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
