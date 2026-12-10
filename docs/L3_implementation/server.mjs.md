# 通知リレー

`POST /notify` は Bearer 認証を先に行い、JSON の `service` と `text` を検証する。本文は 64 KiB まで受け付ける（`server.mjs:17-69`）。

Slack にサービス名と本文を改行で連結して送信し、成功応答の本文が `ok` のとき HTTP 200 を返す。Slack への通信は 5 秒でタイムアウトし、配信失敗と区別する。送信は同期で、再試行は行わない（`server.mjs:71-94`）。

起動時に共有トークンと Slack Webhook URL を環境変数から検証する。Compose はコンテナの待ち受けポートをホストの二つのアドレスに公開する（`server.mjs:98-109`、`compose.yaml:1-9`）。
