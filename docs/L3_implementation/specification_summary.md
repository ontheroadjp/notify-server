# 実装仕様の概要

## 通知 API

`POST /notify` が Bearer トークンと JSON 本文を受け取り、通知を Slack に中継する。入力と応答は [通知 API 仕様](api.md) を参照（`server.mjs:91-139`）。

## 配信

サービス名と本文を改行で結合し、設定済みの Slack Incoming Webhook に同期送信する。起動時に読み込んだ `threads.json` に `repo` が登録されている場合は `thread_ts` を付与してスレッド返信として送信し、未指定または未登録の場合はチャンネル直下へ送信する。有効な `pane_url` がある場合は通知にペイン詳細へのリンクを追加する。本文が `ok` の成功応答を受信した場合に、呼び出し元へ成功を返す。配信タイムアウトは 5 秒（`server.mjs:6-11`、`server.mjs:26-102`、`server.mjs:170-192`）。

転送を試みた通知ごとに `logs/relay.jsonl` に結果を記録する。任意の `repo` が指定された場合は対象リポジトリも記録する（`server.mjs:132-140`、`server.mjs:190`）。

## 起動

Compose は共有トークンと Webhook URL を渡し、ループバックと既存の Tailscale IP に公開する。ホストの `logs/` にログを保存し、`threads.json` を読み取り専用でマウントする（`Dockerfile:1-6`、`compose.yaml:1-23`、`compose.sh:40-47`、`server.mjs:195-212`）。
