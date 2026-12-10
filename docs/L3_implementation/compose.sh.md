# Compose 起動ラッパー

初回の `up` で `${XDG_CONFIG_HOME:-$HOME/.config}/notify-server/token` に共有トークンを保存する。同じディレクトリの権限を制限した一時ファイルから、確定済みのファイルを上書きせずに公開する（`compose.sh:4-21`）。

以後は保存されたトークンを検証し、`NOTIFY_TOKEN` として Compose に渡す（`compose.sh:23-36`）。
