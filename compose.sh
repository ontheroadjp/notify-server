#!/usr/bin/env bash
set -euo pipefail

token_dir="${XDG_CONFIG_HOME:-$HOME/.config}/notify-server"
token_file="$token_dir/token"

generate_token() (
  umask 077
  mkdir -p -- "$token_dir"
  temporary_token=$(mktemp -- "$token_dir/.token.XXXXXXXX")
  trap 'rm -f -- "$temporary_token"' EXIT
  openssl rand -hex 32 > "$temporary_token"

  # A concurrent start may have installed its token while we generated ours.
  if ! ln -T -- "$temporary_token" "$token_file" 2>/dev/null && [[ ! -f "$token_file" ]]; then
    printf 'Could not install the notification token at %s\n' "$token_file" >&2
    return 1
  fi
)

if [[ "${1:-}" == up && ! -e "$token_file" && ! -L "$token_file" ]]; then
  generate_token
fi

if [[ ! -f "$token_file" || ! -r "$token_file" ]]; then
  printf 'Notification token is unavailable at %s. Run ./compose.sh up first.\n' "$token_file" >&2
  exit 1
fi

mapfile -t token_lines < "$token_file"
if [[ "${#token_lines[@]}" != 1 || ! "${token_lines[0]:-}" =~ ^[^[:space:]]+$ ]]; then
  printf 'Notification token must be one nonempty line without whitespace: %s\n' "$token_file" >&2
  exit 1
fi

export NOTIFY_TOKEN="${token_lines[0]}"
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
exec docker compose "$@"
