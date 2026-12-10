# 通知リレー

`POST /notify` は Bearer 認証を先に行い、JSON の `service` と `text` を検証する。任意の `repo` は、指定されたときだけ空白だけでない 200 文字以内の文字列であることを検証する。本文は 64 KiB まで受け付ける（`server.mjs:6-9`、`server.mjs:20-50`、`server.mjs:62-87`）。

Slack にサービス名と本文を改行で連結して送信し、成功応答の本文が `ok` のとき HTTP 200 を返す。Slack への通信は 5 秒でタイムアウトし、配信失敗と区別する。送信は同期で、再試行は行わない（`server.mjs:9`、`server.mjs:89-113`）。

配信を試みた通知ごとに UTC 時刻、サービス名、HTTP ステータス、結果を `logs/relay.jsonl` に追記する。`repo` が指定された通知では、対象リポジトリとして `repo` も記録する。未指定ならキー自体を出力しない（`JSON.stringify` が `undefined` を省く）。`repo` は Slack の本文に含めない。ログの書き込み失敗は標準エラーに出力し、配信結果を返す（`server.mjs:52-60`、`server.mjs:111`）。

起動時に共有トークンと Slack Webhook URL を環境変数から検証する。Compose はコンテナの待ち受けポートをホストの二つのアドレスに公開する（`server.mjs:116-127`、`compose.yaml:14-16`）。

## 変更履歴（git log より自動生成）

- a1ced77 feat(#8): record the optional repo in the relay log
- ca75b60 Slack 転送結果を logs/ に記録する (#7)
- a041890 feat(#2): add Slack notification relay (#3)
