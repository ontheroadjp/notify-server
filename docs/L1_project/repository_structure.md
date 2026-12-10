# リポジトリ構成

| パス | 責務と根拠 |
| --- | --- |
| `server.mjs` | HTTP API、Slack 配信、配信ログを管理し、起動時に実行時設定を検証する（`server.mjs:46-121`）。 |
| `Dockerfile`・`.dockerignore` | Node.js 24 を非 root ユーザーで起動し、運用ログをビルドコンテキストから除外する（`Dockerfile:1-6`、`.dockerignore:1`）。 |
| `compose.sh` | 共有トークンを初回だけ生成し、以後の Compose 操作で再利用する。起動時にホストのログディレクトリを用意する（`compose.sh:4-44`）。 |
| `compose.yaml`・`.env.example` | ホスト側の公開先と実行時設定を定義する（`compose.yaml:1-16`、`.env.example:1-3`）。 |
| `logs/` | 起動時に作る配信ログの保存先（`compose.sh:39-44`、`compose.yaml:8-13`、`server.mjs:46-54`）。 |
| `test/` | HTTP 経由の API テストと配信ログの検証（`test/server.test.mjs:9-139`）。 |
| `docs/` | 設計・運用文書と [リポジトリプロファイル](../.ai/repo.profile.json)。 |
| `.claude/`・`.codex/` | ローカルのツールキット資産（`CLAUDE.md:15-17`）。 |
