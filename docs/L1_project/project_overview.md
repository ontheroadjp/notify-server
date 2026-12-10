# プロジェクト概要

notify-server は、AI ツールのフックなどから受け取った通知を一つの Slack チャンネルへ転送するサービス。Node.js 24 標準機能の HTTP サーバーを Docker Compose で起動する（`Dockerfile:1-6`、`compose.yaml:1-16`、`server.mjs:110-121`）。

共有 Bearer トークンで認証し、送信元のサービス名と通知本文を同期配信する。通知元で Slack の接続設定を持たずに済むよう、Webhook URL はリレーの実行時設定に集約する（`compose.yaml:5-7`、`server.mjs:56-107`、`server.mjs:110-119`）。
