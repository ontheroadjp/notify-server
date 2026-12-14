# リレーの統合テスト

ローカル HTTP サーバーを Slack の代わりに使い、認証・入力検証、投稿内容、配信失敗、タイムアウトを確認する。ペイン URL 付き投稿ではプレーン本文、リンク、プレビュー無効化を確認し、不正な URL は通常の通知に戻ることを検証する。一時ディレクトリを使って JSON Lines への追記内容と、ログの書き込み障害時の応答も検証する。さらに `parseThreadTs` と `loadThreads` による `threads.json` の解析・検証、`repo` に応じた `thread_ts` 付与とフォールバック、および不正な `threads.json` による起動時異常終了（終了コード 1）を検証する（`test/server.test.mjs:12-369`）。

## 変更履歴（git log より自動生成）

- 05c7834 feat(#12): route Slack notifications to configured threads by repo
- 5774f12 Link tmux panes in Slack notifications (#11)
- 910a6cf Record the optional repo in the relay log (#9)
- ca75b60 Slack 転送結果を logs/ に記録する (#7)
- a041890 feat(#2): add Slack notification relay (#3)
