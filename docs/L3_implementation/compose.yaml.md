# Compose 起動定義

リレーをビルドしてトークンと Webhook URL を実行環境から渡す。ホストの `logs/` を `/app/logs` にバインドマウントし、起動ラッパーから受け取る UID と GID でリレーを実行する。ホストのループバックと既存の Tailscale IP に同じ TCP ポートを公開する（`compose.yaml:1-16`）。
