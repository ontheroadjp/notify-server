# 通知リレー

`POST /notify` は Bearer 認証を先に行い、JSON の `service` と `text` を検証する。任意の `repo` は、指定されたときだけ空白だけでない 200 文字以内の文字列であることを検証する。本文は 64 KiB まで受け付ける（`server.mjs:6-11`、`server.mjs:22-24`、`server.mjs:104-130`、`server.mjs:142-168`）。

Slack にサービス名と本文を改行で連結して送信し、成功応答の本文が `ok` のとき HTTP 200 を返す。Slack への通信は 5 秒でタイムアウトし、配信失敗と区別する。送信は同期で、再試行は行わない（`server.mjs:9`、`server.mjs:170-192`）。

起動時に `threads.json` を読み込み、`repo` から Slack `thread_ts` への対応表を構築する。値は `thread_ts` 文字列（`<数字>.<数字>`）または Slack メッセージの HTTPS パーマリンク URL（`/archives/<channel>/p<digits>`、およびクエリの `thread_ts`）を受け付ける。`threads.json` が存在しない（`ENOENT`）場合は空の対応表として起動し、JSON 構文エラーや非オブジェクト・不正なキー/値がある場合は標準エラーへ出力して終了コード 1 で停止する（`server.mjs:10-11`、`server.mjs:26-72`、`server.mjs:204-211`）。

通知の `repo` が対応表に一致する場合は、Slack 送信ペイロードに `thread_ts` を付与してスレッド返信として送信する。`repo` 未指定または未登録の場合は `thread_ts` を付与せずチャンネル直下へ送信する（`server.mjs:74-76`、`server.mjs:144`、`server.mjs:173-177`）。

有効な `pane_url` がある場合は、本文をプレーンテキストのセクションとして表示し、リンク専用のセクションに「tmux ペインを開く」を追加する。絶対 HTTP(S) URL を検証し、資格情報や Slack のリンク構文を崩す文字を含む入力はリンクに使わない。リンクがある投稿ではプレビューを無効にする。不正値や未指定の場合は既存の本文のみを配信する（`server.mjs:74-102`）。

配信を試みた通知ごとに UTC 時刻、サービス名、HTTP ステータス、結果を `logs/relay.jsonl` に追記する。`repo` が指定された通知では、対象リポジトリとして `repo` も記録する。未指定ならキー自体を出力しない（`JSON.stringify` が `undefined` を省く）。`repo` は Slack の本文に含めない。`pane_url` と `thread_ts` はログに記録しない。ログの書き込み失敗は標準エラーに出力し、配信結果を返す（`server.mjs:132-140`、`server.mjs:190`）。

起動時に共有トークンと Slack Webhook URL を環境変数から検証する。Compose はコンテナの待ち受けポートをホストの二つのアドレスに公開する（`server.mjs:195-212`、`compose.yaml:21-23`）。

## 変更履歴（git log より自動生成）

- 05c7834 feat(#12): route Slack notifications to configured threads by repo
- 5774f12 Link tmux panes in Slack notifications (#11)
- 910a6cf Record the optional repo in the relay log (#9)
- ca75b60 Slack 転送結果を logs/ に記録する (#7)
- a041890 feat(#2): add Slack notification relay (#3)
