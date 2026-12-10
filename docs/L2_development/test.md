# テスト

Node.js 24 で `node --test` を実行する。ローカル HTTP サーバーが Slack の応答を模擬し、認証・入力不正時の配信抑止、正常時の投稿内容、上流エラー、タイムアウト、配信ログの追記と書き込み障害時の応答を検証する（`test/server.test.mjs:9-139`）。実際の Slack への配信は [README](../../README.md) の手順で確認する。
