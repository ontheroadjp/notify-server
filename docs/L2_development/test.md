# テスト

Node.js 24 で `node --test` を実行する。ローカル HTTP サーバーが Slack の応答を模擬し、認証・入力不正時の配信抑止、正常時の投稿内容、上流エラー、タイムアウトを検証する（`test/server.test.mjs:6-82`）。実際の Slack への配信は [README](../../README.md) の手順で確認する。
