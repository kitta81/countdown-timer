import { Button, Group, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { useState } from 'react';

interface Props {
  onAdd: (title: string, targetAt: number, memo: string) => void;
}

export function CountdownForm({ onAdd }: Props) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [memo, setMemo] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const targetAt = new Date(target).getTime();
    if (title.trim() === '' || target === '' || Number.isNaN(targetAt)) {
      setError('タイトルと目標日時を入力してください');
      return;
    }
    onAdd(title, targetAt, memo);
    setTitle('');
    setTarget('');
    setMemo('');
    setError('');
  };

  return (
    <Stack gap="sm">
      <Group align="flex-end" grow>
        <TextInput
          label="タイトル"
          placeholder="例: 発売日"
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <TextInput
          label="目標日時"
          type="datetime-local"
          value={target}
          onChange={(event) => setTarget(event.currentTarget.value)}
        />
        <Button onClick={handleSubmit}>追加</Button>
      </Group>
      <Textarea
        label="メモ（任意）"
        placeholder="例: 持ち物、場所など"
        autosize
        minRows={1}
        value={memo}
        onChange={(event) => setMemo(event.currentTarget.value)}
      />
      {error !== '' && (
        <Text size="sm" c="red" role="alert">
          {error}
        </Text>
      )}
    </Stack>
  );
}
