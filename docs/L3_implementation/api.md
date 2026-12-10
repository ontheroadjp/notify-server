# 通知 API

`POST /notify` は共有 Bearer トークンと `application/json` を要求する。JSON の `service` と `text` は空白だけの値を除く必須文字列。本文上限は 64 KiB（`server.mjs:4-5`、`server.mjs:17-69`）。

| HTTP | 応答の意味 |
| --- | --- |
| 200 | Slack が受理。応答は `{"ok":true}` |
| 400 | JSON または通知内容が不正 |
| 401 | Bearer トークンがないか一致しない |
| 404 | パスが不明 |
| 405 | メソッドが不正。許可するメソッドは POST |
| 413 | 本文が上限を超過 |
| 415 | Content-Type が不正 |
| 502 | Slack 配信失敗 |
| 504 | Slack 配信タイムアウト |

失敗応答は JSON の `error` にエラーコードを含む（`server.mjs:12-15`、`server.mjs:17-95`）。
