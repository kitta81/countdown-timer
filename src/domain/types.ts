// カウントダウン1件。targetAt は目標日時の epoch ミリ秒。
export interface Countdown {
  id: string;
  title: string;
  targetAt: number;
  // 項目ごとのメモ。未入力は空文字。
  memo: string;
  // ピン留め。一覧の先頭グループに固定表示する。
  pinned: boolean;
}

// 残り時間の分解結果。finished は期限到達（ちょうど含む）を表す。
export interface RemainingTime {
  finished: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

// 期限の近さの段階。強調表示の判定に使う。
// finished: 期限到達 / imminent: 残り1時間以内 / soon: 残り24時間以内 / normal: それ以外
export type UrgencyLevel = 'finished' | 'imminent' | 'soon' | 'normal';
