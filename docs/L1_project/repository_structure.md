# リポジトリ構成

| パス | 責務と根拠 |
| --- | --- |
| `server.mjs` | HTTP API と Slack 配信。起動時に実行時設定を検証する（`server.mjs:44-109`）。 |
| `Dockerfile` | Node.js 24 を使い、非 root ユーザーで API を起動する（`Dockerfile:1-5`）。 |
| `compose.yaml`・`.env.example` | ホスト側の公開先と実行時設定を定義する（`compose.yaml:1-9`、`.env.example:1-4`）。 |
| `test/` | HTTP 経由の API テスト（`test/server.test.mjs:6-82`）。 |
| `docs/` | 設計・運用文書と [リポジトリプロファイル](../.ai/repo.profile.json)。 |
| `.claude/`・`.codex/` | ローカルのツールキット資産（`CLAUDE.md:15-17`）。 |
