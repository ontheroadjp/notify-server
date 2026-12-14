# Compose 起動定義

リレーをビルドしてトークンと Webhook URL を実行環境から渡す。ホストの `logs/` を `/app/logs` に、`threads.json` を `/app/threads.json`（読み取り専用）にバインドマウントし、起動ラッパーから受け取る UID と GID でリレーを実行する。ホストのループバックと既存の Tailscale IP に同じ TCP ポートを公開する（`compose.yaml:1-23`）。

起動には `./compose.sh up -d --build` を使う。直接 `docker compose up` を実行する場合は、共有トークンなどの環境変数を用意し、コンテナの実行 UID/GID（既定は `1000:1000`）で書き込める `logs/` と、読み取れる `threads.json` をあらかじめ作成する。Compose によるマウント元の自動作成は無効にしている（`compose.yaml:5-20`、`compose.sh:40-47`）。

## 変更履歴（git log より自動生成）

- 05c7834 feat(#12): route Slack notifications to configured threads by repo
- f08eac8 chore(compose): add restart policy to notify service
- ca75b60 Slack 転送結果を logs/ に記録する (#7)
- a041890 feat(#2): add Slack notification relay (#3)
