# カウントダウンタイマー

![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fkitta81%2Fcountdown-timer%2Fmetrics%2Fmetrics%2Fbadge.json)

目標日時（日付＋時刻）とタイトルを設定すると、残り時間を「あと○日 ○時間 ○分 ○秒」とリアルタイム表示するカウントダウンタイマー。複数のカウントダウンを登録でき、ブラウザの localStorage に保存されるため、再訪時にも復元される。バックエンドはない。

公開先: https://kitta81.github.io/countdown-timer/

## 開発ルール

開発の進め方・規約は [AGENTS.md](AGENTS.md) にまとめています。作業前に必ず目を通してください。タスク別の手順書は [docs/skills/](docs/skills/) にあります。機能仕様は [docs/spec.md](docs/spec.md)、設計は [docs/design.md](docs/design.md) が正です。

## 開発

最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック（tsc）
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run test:coverage` — カバレッジ付きテスト
- `npm run build` — ビルド（`dist/` に出力）
- `npm run test:e2e` — E2Eテスト（Playwright、要ブラウザ）

## 機能

- タイトルと目標日時を指定してカウントダウンを追加できる
- 残り時間を1秒ごとに更新して表示する。期限を過ぎたら「終了」表示になる
- 一覧は期限の近い順に並び、終了したものは後ろに置かれる
- 複製ボタンで既存項目を「元のタイトルのコピー」として複製できる
- 削除ボタンで個別に消せるほか、終了した項目だけを一括削除できる（終了項目がないときはボタンが無効化される）
- 一覧は localStorage に保存され、再訪時に復元される。PWA（ホーム画面に追加可能）

## リリース

- バージョン管理と変更履歴（CHANGELOG）の生成には release-please を使用する
- コミットメッセージの先頭に `feat:`（新機能）、`fix:`（修正）などの種別を付けると、バージョン番号と変更履歴に反映される

## CI/CD

- PR 作成時：GitHub Actions（CI）が型チェック・Lint・カバレッジ付きテスト・ビルド・E2Eテストを実行し、カバレッジレポートをアーティファクトに保存
- README 上部のバッジで最新のカバレッジ（lines）を表示（metrics ブランチの `metrics/badge.json` から自動更新。色は 90%以上で緑、80%以上で黄、それ以下で赤）
- PR 作成時：プレビュー環境が自動で用意され、確認用URLがPRにコメントされる
- main へのマージ時：GitHub Pages（gh-pages ブランチ）へ自動デプロイ
