# 開発・運用モデル

環境変数の設定とフックの送信例は [README](../../README.md) を参照。Docker Compose は既存のループバックと Tailscale IP に同じホストポートを公開し、Webhook URL と共有トークンをリレーに渡す（`compose.yaml:5-7`、`compose.yaml:14-16`）。

ホスト側の `compose.sh` は初回の `up` でユーザー設定ディレクトリに共有トークンを作成する。同じファイルをフックと Compose が読み、コンテナの再作成後も同じ認証情報を使う。

| 操作 | コマンド |
| --- | --- |
| 起動 | `./compose.sh up -d --build` |
| ビルドのみ（初回起動後） | `./compose.sh build` |
| 停止とコンテナ削除 | `./compose.sh down` |
| テスト | `node --test` |

実装作業は `/work` から開始する（`CLAUDE.md:19-27`）。アプリの検証コマンドは [リポジトリプロファイル](../.ai/repo.profile.json) に記録する。

## 未確認事項

別端末からの Tailscale 到達性は実機未検証。確認には、ホストでスタックを起動し、別の Tailscale 端末から README の通知リクエストを送る。
