# リポジトリ構成

| パス | 責務と根拠 |
| --- | --- |
| `server.mjs` | HTTP API、Slack 配信（`repo` によるスレッド振り分けを含む）、配信ログを管理し、起動時に実行時設定と `threads.json` を検証する（`server.mjs:26-212`）。 |
| `Dockerfile`・`.dockerignore` | Node.js 24 を非 root ユーザーで起動し、運用ログと `threads.json` をビルドコンテキストから除外する（`Dockerfile:1-6`、`.dockerignore:1-2`）。 |
| `compose.sh` | 共有トークンを初回だけ生成し、以後の Compose 操作で再利用する。起動時にホストのログディレクトリと未作成の `threads.json` を用意する（`compose.sh:4-47`）。 |
| `compose.yaml`・`.env.example`・`threads.example.json` | ホスト側の公開先、実行時設定、および `repo` とスレッドの対応表雛形を定義する（`compose.yaml:1-23`、`.env.example:1-3`、`threads.example.json:1-4`）。 |
| `logs/` | 起動時に作る配信ログの保存先（`compose.sh:40-45`、`compose.yaml:10-14`、`server.mjs:132-140`）。 |
| `test/` | HTTP 経由の API テスト、スレッド振り分け、配信ログの検証（`test/server.test.mjs:12-369`）。 |
| `docs/` | 設計・運用文書と [リポジトリプロファイル](../.ai/repo.profile.json)。 |
| `.claude/`・`.codex/` | ローカルのツールキット資産（`CLAUDE.md:15-17`）。 |
