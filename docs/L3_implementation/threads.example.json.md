# スレッド対応表の雛形

`repo` と Slack スレッド（`thread_ts` 文字列または Slack メッセージの HTTPS パーマリンク URL）の対応を定義する `threads.json` のサンプルファイル。リポジトリ直下に `threads.json` としてコピー・編集して利用する。`threads.json` 自体は Git と Docker ビルドコンテキストから除外する（`threads.example.json:1-4`、`.gitignore:16`、`.dockerignore:2`）。

## 変更履歴（git log より自動生成）

- 05c7834 feat(#12): route Slack notifications to configured threads by repo
