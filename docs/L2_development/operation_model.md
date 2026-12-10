# 開発・運用モデル

環境変数の設定とフックの送信例は [README](../../README.md) を参照。Docker Compose は既存のループバックと Tailscale IP に同じホストポートを公開し、Webhook URL と共有トークンをリレーに渡す（`compose.yaml:1-9`）。

| 操作 | コマンド |
| --- | --- |
| ビルド | `docker compose build` |
| 起動 | `docker compose up -d --build` |
| 停止 | `docker compose down` |
| テスト | `node --test` |

実装作業は `/work` から開始する（`CLAUDE.md:19-27`）。アプリの検証コマンドは [リポジトリプロファイル](../.ai/repo.profile.json) に記録する。

## 未確認事項

別端末からの Tailscale 到達性は実機未検証。確認には、ホストでスタックを起動し、別の Tailscale 端末から README の通知リクエストを送る。

ホスト側の `compose.sh` は初回の `up` でユーザー設定ディレクトリに共有トークンを作成する。同じファイルをフックと Compose が読み、コンテナの再作成後も同じ認証情報を使う。
