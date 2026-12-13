// カウントダウン1件。targetAt は目標日時の epoch ミリ秒。
export interface Countdown {
  id: string;
  title: string;
  targetAt: number;
}

// 残り時間の分解結果。finished は期限到達（ちょうど含む）を表す。
export interface RemainingTime {
  finished: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}
