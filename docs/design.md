# カウントダウンタイマー 設計書

この文書は、カウントダウンタイマーの設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

## 1. 全体構成

- シングルページアプリケーション（SPA）。ビルド成果物は静的ファイルのみで、GitHub Pages（`/countdown-timer/`）から配信される。バックエンドはない
- React + Vite + TypeScript。UIは Mantine。独自CSSは持たない
- 保存するのはカウントダウン一覧のみで、localStorage に置く。外部サービスとの通信は行わない
- PWA対応（vite-plugin-pwa、自動更新）

| ファイル                           | 主な公開物                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 役割                                                                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/types.ts`              | `Countdown` / `CountdownColor` / `RemainingTime` / `DisplayUnit` / `UrgencyLevel`                                                                                                                                                                                                                                                                                                                                                                                                                   | データの形の定義                                                                                                                                           |
| `src/domain/logic.ts`              | `COUNTDOWN_COLORS` / `countFinishedCountdowns` / `countPinnedCountdowns` / `countDueThisMonthCountdowns` / `countDueNextMonthCountdowns` / `countCountdownsByColor` / `finishedCountdownPercent` / `nextCountdownId` / `remainingTime` / `formatRemaining` / `formatCopyText` / `urgencyLevel` / `sortCountdowns` / `addCountdown` / `duplicateCountdown` / `filterCountdowns` / `filterPinnedCountdowns` / `updateCountdownMemo` / `removeCountdown` / `removeFinishedCountdowns` / `formatTarget` | 残り時間の計算・整形、期限の近さの判定、並び替え、追加・複製・メモ更新・個別削除・終了項目の一括削除・検索絞り込み。すべて純粋関数で、現在時刻は引数で渡す |
| `src/domain/storage.ts`            | `loadCountdowns` / `saveCountdowns` / `parseCountdowns`                                                                                                                                                                                                                                                                                                                                                                                                                                             | localStorage への保存・読み込みと、壊れたデータの防御                                                                                                      |
| `src/components/CountdownForm.tsx` | `CountdownForm`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | タイトル・目標日時・色ラベル・メモ（任意）の入力、検証、追加の通知                                                                                         |
| `src/components/CountdownCard.tsx` | `CountdownCard`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 1件分の表示（残り時間・終了・メモの表示と編集・目標日時・残り時間のコピー・複製・削除）。コピーは Mantine の `useClipboard` を使う                         |
| `src/App.tsx`                      | `App` コンポーネント                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 組み立て専用。一覧の状態、1秒ごとの現在時刻更新、保存の同期                                                                                                |
| `src/main.tsx`                     | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | エントリポイント                                                                                                                                           |

## 2. 状態と更新

- カウントダウン一覧は React の state で持ち、初期値は localStorage から読み込む
- 現在時刻 `now` を state で持ち、`setInterval` で1秒ごとに更新する。残り時間の表示はこの `now` から純粋関数で導出する
- 一覧が変わるたびに localStorage へ保存する（`useEffect`）
- 並び順は表示時に `sortCountdowns` で導出し、保存データ自体の順序は登録順のままにする
- 検索語とピン留めのみ表示の切り替えは `App` の state で持ち保存せず、表示時に `filterCountdowns(items, searchQuery)` と（オンのとき）`filterPinnedCountdowns` で絞り込んでから並べ替える。該当なしと0件は別のメッセージで区別する
- 終了項目の件数は `countFinishedCountdowns(items, now)`、割合は計算済みの件数から `finishedCountdownPercent(finishedCount, items.length)`（四捨五入した整数%、全0件は0%）で導出し、一覧上部のサマリ（全件数付き、0件でも表示）と一括削除ボタンに表示し、0件ならボタンを無効化する。ピン留め項目の件数は `countPinnedCountdowns(items)`、割合は計算済みの件数から `pinnedCountdownPercent(pinnedCount, items.length)`（四捨五入した整数%、全0件は0%）で導出し、一覧上部に全件数付きで常時表示する。今週期限の項目数は `countDueThisWeekCountdowns(items, now)`（月曜始まりの週の期限を終了済みかどうかを問わず数える）、今月期限の項目数は `countDueThisMonthCountdowns(items, now)`（現在時刻と同じ年月の期限を終了済みかどうかを問わず数える）、来月期限の項目数は `countDueNextMonthCountdowns(items, now)`（翌年月の期限を終了済みかどうかを問わず数える）で導出し、一覧上部に常時表示する。今年期限の項目数は `countDueThisYearCountdowns(items, now)`（現在時刻と同じ年の期限を終了済みかどうかを問わず数える）、来年期限の項目数は `countDueNextYearCountdowns(items, now)`（翌年の期限を終了済みかどうかを問わず数える）で導出し、一覧上部に常時表示する。平均残り日数は `averageRemainingDays(items, now)`（未終了のみ、実時間差の日換算の平均、未終了なしは null）で導出し、小数第1位まで四捨五入して一覧上部に常時表示する。色ラベル別の項目数と割合は `countCountdownsByColor(items)`（なし含む全色を定義順に数え、割合は四捨五入した整数%・全0件は0%）で導出し、一覧上部に常時表示する。サマリは検索絞り込みの影響を受けず全項目を対象にする。一括削除は `removeFinishedCountdowns(items, now)` で期限ちょうど・期限超過だけを取り除く

## 3. 残り時間の計算

- `remainingTime(targetAt, now)` が日・時・分・秒に分解する。1秒未満は切り上げ、期限ちょうど・超過は `finished` とする
- 表示文字列は `formatRemaining(remaining, unit)` が作る。`unit` は `DisplayUnit`（`standard` は日・時間・分・秒の分解、それ以外はその単位の合計で端数切り上げ）。終了時は単位によらず「終了」。選択中の単位は `App` の state で持ち保存せず、`CountdownCard` へ渡して表示とコピー用テキスト（`formatCopyText(item, now, unit)`）の両方に使う
- 次に期限が来る項目は `nextCountdownId(items, now)`（未終了で最も期限が近いもの、同期限は登録順で先、未終了なしは null）で全項目から判定し、`App` が `isNext` としてカードへ渡す。カードは「次に期限」バッジを付け、期限の近さの強調がないときは枠を teal にする
- 期限の近さは `urgencyLevel(targetAt, now)` が段階（`finished` / `imminent`: 残り1時間以内 / `soon`: 残り24時間以内 / `normal`）で返す。閾値は「以内」（ちょうどを含む）。`CountdownCard` は段階に応じてバッジ（「まもなく」/「24時間以内」）とカード枠・残り時間の色を変える。色は Mantine のテーマ変数（`--mantine-color-red-6` / `--mantine-color-orange-6`）を使い、ダークモードでも破綻しないようにする
- 目標日時の表示は `Intl.DateTimeFormat('ja-JP')` で整形する

## 4. 保存スキーマ

- キーは `countdown-timer-items`、形式は `{ version: 4, items: [{ id, title, targetAt, memo, pinned, color }] }`（`SCHEMA_VERSION = 4`）。version 1（メモなし）は読み込み時にメモ空文字・未ピン留め・色なしで、version 2（ピン留めなし）は未ピン留め・色なしで、version 3（色ラベルなし）は色なしで移行する。色ラベルの選択肢は `COUNTDOWN_COLORS`（domain/logic.ts）に置き、フォームの選択とカードのバッジ表示で共用する
- 読み込みは防御的に行う。壊れたJSON・未知のバージョンは空配列、不正な要素（型違い・空タイトル・非有限の日時）は除いて読み込む
- スキーマを変えるときは AGENTS.md の「スキーマ変更の作法」に従い、旧形式からの移行とテストを入れる

## 5. テスト

- ロジック（残り時間・並び替え・追加・複製（色ラベルの引き継ぎ含む）・メモ更新・個別削除・終了項目の一括削除）と保存（読み書き・壊れたデータ・version 1〜3 からの移行）は純粋関数として単体テストする
- 画面は React Testing Library で、追加（メモ付き含む）・メモの編集／キャンセル／削除・複製・個別削除・一括削除とその無効化・復元・終了表示・検証エラーを確認する
- カバレッジ閾値は全項目90%。E2E（Playwright）は追加→再読み込みで復元→削除の流れを確認する

## 6. 配信・CI・リリース

- デプロイは GitHub Actions から gh-pages ブランチへ（deploy.yml）。PRプレビューも gh-pages 方式前提（preview.yml）
- CI（ci.yml）は型チェック・Lint・カバレッジ付きテスト・ビルド・E2E・npm audit。CodeQL は別ワークフロー
- バージョン管理と CHANGELOG は release-please。リリースPRのマージ条件は AGENTS.md の「リリース方針」を参照
- 死活監視（uptime.yml）の対象は公開サイト1つ: カウントダウンタイマー（https://kitta81.github.io/countdown-timer/）
- メトリクス履歴は metrics ブランチに記録し、README のカバレッジバッジに使う

## 7. バックエンド・エラー監視を使わない判断

- テンプレート元（todo-app）には Supabase 同期と Sentry があるが、このアプリは端末内だけで完結する小さな道具のため、どちらも外した
- 環境変数は不要（`.env.example` 参照）。deploy.yml でも環境変数を渡さない
- 将来必要になったら、ユーザーの判断を仰いでから導入する
