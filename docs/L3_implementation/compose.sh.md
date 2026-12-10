# Compose 起動ラッパー

初回の `up` で `${XDG_CONFIG_HOME:-$HOME/.config}/notify-server/token` に共有トークンを保存する。同じディレクトリの権限を制限した一時ファイルから、確定済みのファイルを上書きせずに公開する（`compose.sh:4-21`）。

以後は保存されたトークンが小文字の16進数64桁の1行であることを検証し、`NOTIFY_TOKEN` として Compose に渡す。末尾の改行は任意で、トークン内の NUL は拒否する（`compose.sh:23-39`）。
