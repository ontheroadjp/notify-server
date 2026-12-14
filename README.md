# notify-server

## Features

AI ツールのフックなどから JSON 通知を受け取り、設定済みの Slack チャンネルに転送します。

## Installation

Docker Compose、Bash、OpenSSL が使えるホストと、そのホストで稼働中の Tailscale が必要です。Slack で投稿先チャンネルの Incoming Webhook URL を発行してください。

```sh
umask 077
cp .env.example .env
```

`.env` に次の値を設定します。

| 変数 | 値 |
| --- | --- |
| `NOTIFY_PORT` | ホストで空いていて、既存の Tailscale アクセスポリシーで許可される TCP ポート。既定値は `8787` |
| `TAILSCALE_IP` | ホスト上の `tailscale ip -4` の出力 |
| `SLACK_WEBHOOK_URL` | 投稿先チャンネルに紐づく Slack Incoming Webhook URL |

`.env` は Git の追跡対象外です。シェルから同名の変数を export している場合、Compose はそちらを優先します。

## Usage

```sh
./compose.sh up -d --build
```

初回の `up` は小文字の16進数64桁の共有トークンを生成し、`${XDG_CONFIG_HOME:-$HOME/.config}/notify-server/token` に権限 `0600` で1行保存します。以後は、コンテナを作り直す場合も同じファイルを読み込みます。従来の起動手順から移行するときは、プロジェクトの `.env` に Webhook URL、Tailscale IP、必要に応じてポートを保存してから上記のコマンドで起動してください。`.env` にある古い `NOTIFY_TOKEN` は削除できます。以前のトークンを使っていたクライアントは、初回起動後のトークンファイルに切り替えてください。

起動直後は `curl -i http://127.0.0.1:8787/notify` で HTTP 405 が返ることを確認してから、通知を送信してください。ポートを変更した場合は、クライアントでも同じポートを使います。

同じホストでは、次のように共有トークンをファイルから読み込んで送信できます。Tailscale 上のクライアントから送る場合は、共有トークンをクライアントに設定し、`127.0.0.1` をホストの Tailscale IPv4 アドレスに置き換えます。

```sh
NOTIFY_TOKEN=$(cat "${XDG_CONFIG_HOME:-$HOME/.config}/notify-server/token")
curl --fail-with-body --silent --show-error --max-time 10 \
  --header "Authorization: Bearer ${NOTIFY_TOKEN}" \
  --header 'Content-Type: application/json' \
  --data '{"service":"AI tool","text":"Task complete"}' \
  http://127.0.0.1:8787/notify
```

JSON の任意フィールド `pane_url` に tmux ダッシュボードのペイン詳細ページの HTTP(S) URL を含めると、Slack 通知に「tmux ペインを開く」リンクが追加されます。URL が未指定または不正でも、通知本文は配信されます。

`repo` ごとに投稿先のスレッドを分けたい場合は、`threads.example.json` を参考にリポジトリ直下へ `threads.json` を作成し、`repo` 文字列と転送先スレッドの `thread_ts`（例: `1700000000.000000`）または Slack メッセージリンク URL（例: `https://example.slack.com/archives/C0123456789/p1700000000000000`）の対応を JSON オブジェクトで記述します。`threads.json` は Git の追跡対象外で、初回の `./compose.sh up` 時に未作成であれば空の `{}` が権限 `0600` で作成されます。`repo` が `threads.json` に一致した通知はそのスレッドへの返信として転送され、未指定または未登録の場合は従来どおりチャンネル直下に投稿されます。`threads.json` を編集した後は `./compose.sh up -d` で再起動すると反映されます。

成功時は HTTP 200 と `{"ok":true}` が返ります。認証エラーは 401、JSON、必須フィールドの不備、不正な `repo` は 400、本文の上限超過は 413、Content-Type の不一致は 415、Slack への配信失敗は 502、タイムアウトは 504 です。停止してコンテナを削除するには `./compose.sh down` を実行します。Node.js 24 で `node --test` を実行できます。

`./compose.sh up` はホストのリポジトリ直下に `logs/` を作成します。Slack への転送を試みた通知ごとに `logs/relay.jsonl` に1行を追記します。各行に UTC 時刻（`timestamp`）、サービス名（`service`）、HTTP ステータス（`status`）、結果（`result`）が入ります。通知に任意の文字列 `repo`（空白のみは不可、200 文字以内）を含めると、対象リポジトリとして `repo` も記録されます。`repo` は Slack のメッセージには含まれません。結果は `delivered`、`slack_delivery_failed`、`slack_timeout` のいずれかです。通知本文、共有トークン、Webhook URL は保存対象外です。

ログはコンテナの再作成後も残ります。作成したユーザーで `tail -f logs/relay.jsonl` を実行すると、転送を確認できます。ログの書き込みに失敗した場合は `./compose.sh logs notify` でエラーを確認できます。

## Design Principles

受け付けた通知は同期的に一度だけ Slack へ送信します。公開ポートはホストのループバックと既存の Tailscale IP にバインドします。製品の設計方針は [L0 の設計ポリシー](docs/L0_concept/policy.md) を参照してください。
