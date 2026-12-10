# notify-server

## Features

AI ツールのフックなどから JSON 通知を受け取り、設定済みの Slack チャンネルに転送します。

## Installation

Docker Compose が使えるホストと、そのホストで稼働中の Tailscale が必要です。Slack で投稿先チャンネルの Incoming Webhook URL を発行してください。

```sh
umask 077
cp .env.example .env
```

`.env` に次の値を設定します。

| 変数 | 値 |
| --- | --- |
| `NOTIFY_PORT` | ホストで空いていて、既存の Tailscale アクセスポリシーで許可される TCP ポート。既定値は `8787` |
| `TAILSCALE_IP` | ホスト上の `tailscale ip -4` の出力 |
| `NOTIFY_TOKEN` | クライアントと共有するランダムな文字列。例として `openssl rand -hex 32` で生成可能 |
| `SLACK_WEBHOOK_URL` | 投稿先チャンネルに紐づく Slack Incoming Webhook URL |

`.env` は Git の追跡対象外です。シェルから同名の変数を export している場合、Compose はそちらを優先します。

## Usage

```sh
docker compose up -d --build
```

起動直後は `curl -i http://127.0.0.1:8787/notify` で HTTP 405 が返ることを確認してから、通知を送信してください。

フックの実行環境に `NOTIFY_TOKEN` を設定し、次のように送信します。Tailscale 上のクライアントは `127.0.0.1` をホストの Tailscale IPv4 アドレスに置き換えます。

```sh
curl --fail-with-body --silent --show-error --max-time 10 \
  --header "Authorization: Bearer ${NOTIFY_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"service":"AI tool","text":"Task complete"}' \
  http://127.0.0.1:8787/notify
```

成功時は HTTP 200 と `{"ok":true}` が返ります。認証エラーは 401、JSON または必須フィールドの不備は 400、本文の上限超過は 413、Content-Type の不一致は 415、Slack への配信失敗は 502、タイムアウトは 504 です。停止するには `docker compose down` を実行します。Node.js 24 で `node --test` を実行できます。

## Design Principles

受け付けた通知は同期的に一度だけ Slack へ送信します。公開ポートはホストのループバックと既存の Tailscale IP にバインドします。製品の設計方針は [L0 の設計ポリシー](docs/L0_concept/policy.md) を参照してください。
