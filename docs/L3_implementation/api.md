# 通知 API

`POST /notify` は共有 Bearer トークンと `application/json` を要求する。JSON の `service` と `text` は空白だけの値を除く必須文字列。任意の `repo` は空白だけでない 200 文字以内の文字列で、文字列以外や範囲外の値は 400。`repo` は Slack の本文には含まれず、ログに記録するほか、起動時に読み込んだ `threads.json` に一致するエントリがあれば対応する `thread_ts` を Slack ペイロードに付与してスレッド返信として送信する（未指定・未登録時はチャンネル直下）。本文上限は 64 KiB（`server.mjs:6-11`、`server.mjs:22-76`、`server.mjs:104-130`、`server.mjs:142-177`）。

`pane_url` は任意の絶対 HTTP(S) URL 文字列。有効なら Slack の通知に「tmux ペインを開く」リンクを追加し、リンクプレビューを無効にする。URL が不正、未指定、または Slack のリンク表示上限を超える場合はリンクを省略する。`pane_url` は配信ログに記録しない（`server.mjs:24-51`、`server.mjs:81-89`）。

| HTTP | 応答の意味 |
| --- | --- |
| 200 | Slack が受理。応答は `{"ok":true}` |
| 400 | JSON、通知内容、または `repo` が不正 |
| 401 | Bearer トークンがないか一致しない |
| 404 | パスが不明 |
| 405 | メソッドが不正。許可するメソッドは POST |
| 413 | 本文が上限を超過 |
| 415 | Content-Type が不正 |
| 502 | Slack 配信失敗 |
| 504 | Slack 配信タイムアウト |

失敗応答は JSON の `error` にエラーコードを含む（`server.mjs:15-18`）。
