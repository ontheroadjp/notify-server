# 実装仕様の概要

## 通知 API

`POST /notify` が Bearer トークンと JSON 本文を受け取り、通知を Slack に中継する。入力と応答は [通知 API 仕様](api.md) を参照（`server.mjs:56-107`）。

## 配信

サービス名と本文を改行で結合し、設定済みの Slack Incoming Webhook に同期送信する。本文が `ok` の成功応答を受信した場合に、呼び出し元へ成功を返す。配信タイムアウトは 5 秒（`server.mjs:6-8`、`server.mjs:83-107`）。

転送を試みた通知ごとに `logs/relay.jsonl` に結果を記録する（`server.mjs:46-54`、`server.mjs:104-106`）。

## 起動

Compose は共有トークンと Webhook URL を渡し、ループバックと既存の Tailscale IP に公開する。ホストの `logs/` にログを保存する（`Dockerfile:1-6`、`compose.yaml:1-16`、`server.mjs:110-121`）。
