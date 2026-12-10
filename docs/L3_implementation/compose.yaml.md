# Compose 起動定義

リレーをビルドしてトークンと Webhook URL を実行環境から渡す。ホストの `logs/` を `/app/logs` にバインドマウントし、起動ラッパーから受け取る UID と GID でリレーを実行する。ホストのループバックと既存の Tailscale IP に同じ TCP ポートを公開する（`compose.yaml:1-16`）。

起動には `./compose.sh up -d --build` を使う。直接 `docker compose up` を実行する場合は、共有トークンなどの環境変数を用意し、コンテナの実行 UID/GID（既定は `1000:1000`）で書き込める `logs/` をあらかじめ作成する。Compose によるマウント元の自動作成は無効にしている（`compose.yaml:4-13`、`compose.sh:38-44`）。
