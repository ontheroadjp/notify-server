# Compose 起動ラッパー

初回の `up` で `${XDG_CONFIG_HOME:-$HOME/.config}/notify-server/token` に共有トークンを保存する。同じディレクトリの権限を制限した一時ファイルから、確定済みのファイルを上書きせずに公開する（`compose.sh:4-23`）。

以後は保存されたトークンが小文字の16進数64桁の1行であることを検証し、`NOTIFY_TOKEN` として Compose に渡す。末尾の改行は任意で、トークン内の NUL は拒否する（`compose.sh:25-38`）。

`up` 時にリポジトリ直下の `logs/` を作成し、`threads.json` が未作成（通常ファイルも symlink も存在しない）であれば権限 `0600` で空の `{}` を既存ファイルを上書きせずに作成する。ホストの起動ユーザーの UID と GID を Compose に渡し、そのユーザーでログディレクトリや設定ファイルを扱えるようにする（`compose.sh:39-47`）。

## 変更履歴（git log より自動生成）

- 05c7834 feat(#12): route Slack notifications to configured threads by repo
- ca75b60 Slack 転送結果を logs/ に記録する (#7)
- b57a1f5 Compose の再作成後も通知トークンを再利用する (#5)
