# AI エージェントのミス記録

## 目的

AI エージェント（親・サブエージェント・レビュアー）が作業中に犯したミスを記録する。ある程度溜まった時点で内容を分析し、ミスが起きないように skill / command / hook を改善するための一次データとして使う。

## 運用ルール

- 末尾に追記するだけにする。既存エントリは編集も削除もしない。例外として、改善後に `status` だけは更新してよい。
- ファイルを増やさない。このファイル 1 つに追記し続ける。
- 観測した事実だけを書く。憶測は書かない。原因が分からない場合は `root_cause: 不明` とする。
- 個人情報、秘密情報、ユーザー固有の絶対パス・ホームディレクトリ名は書かない。
- 書き込むのは AI だけで、人間は読むだけにする。AI は `/work` の実行中に、承認済みプランの最終項目に従って自動で追記する。追記の契約の正本は `commands/work.md` の「ミス・停止ログへの自動追記（共有契約）」。
- 雛形の「（まだありません…）」行は、最初の追記時に限り削除してよい。

## 記録対象

- 記録する: AI のミス。ユーザーやレビュアー、CI、hook の指摘で発覚したものを含む。
- 記録しない: 設計どおりの承認待ち、正常な完了、ユーザーの方針変更。
- ワークフローが完了せず停止した事例は `log_workflow_stops.md` に記録する。

## エントリ形式

1 エントリは 1 つの `###` 見出しとし、下のキーを固定の順序で書く。見出しは `YYYY-MM-DD-NN <一行要約>`（NN は同日内の連番）。

```text
### YYYY-MM-DD-NN <一行要約>
date:
agent:            # 親 / サブエージェント名 / レビュアー
workflow:         # work / task / task-manager / docs-sync / git-pr / review-merge など
step:             # command 仕様上の位置。例: task Phase 1 Step 2
issue_pr:         # 例: #123 / PR #124 / none
category:         # 下記の語彙から 1 つ
detected_by:      # self | user | reviewer | ci | hook
what_happened:    # 事実のみ
root_cause:       # 仕様の曖昧さ | 仕様の欠落 | 仕様に従わなかった | 文脈不足 | ツール制約 | 不明
impact:           # 手戻り規模。例: 再作業、誤 commit、報告漏れ
preventable_by:   # skill_change | hook | doc | none | unknown
improvement:      # 具体的な改善案。対象ファイルと変更内容
status:           # open | addressed(#issue) | wontfix
```

### category の語彙

- `plan_deviation`: 承認済みプランからの逸脱
- `scope_creep`: 範囲を超えた変更
- `wrong_branch_or_git_state`: 誤ったブランチや git 状態での操作
- `ownership_violation`: 委譲境界の越境（親が行うべきことを他が行った、またはその逆）
- `misreport`: 誤報告・報告漏れ
- `wrong_assumption`: 確認せずに置いた誤った前提
- `language_policy`: 言語指示（日本語対応など）の違反
- `tool_misuse`: ツールの誤用
- `other`: 上記以外

## エントリ

### 2026-12-10-01 待ち受け前に通知を送る手順を案内した
date: 2026-12-10
agent: 親
workflow: task
step: task Phase 1 Step 3.2
issue_pr: #2
category: wrong_assumption
detected_by: user
what_happened: Compose の起動コマンド直後に通知を送る手順を案内した。ユーザーのリクエストは接続リセットになり、後続の接続では HTTP 200 が返った。
root_cause: 不明
impact: 配信確認を再実行した。
preventable_by: doc
improvement: README の起動手順に待ち受けの確認を追加した。
status: open

### 2026-12-10-02 テストで存在しない一時ディレクトリ API を呼び出した
date: 2026-12-10
agent: notify_server_dev
workflow: task
step: task Phase 1 Step 3
issue_pr: #6
category: tool_misuse
detected_by: self
what_happened: ログのテストで `TestContext.mkdtempSync` を呼び出し、追加した2件が TypeError で失敗した。
root_cause: 不明
impact: 一時ディレクトリの作成処理を修正してテストを再実行した。
preventable_by: none
improvement: `node:fs/promises` の `mkdtemp` とテスト終了時のクリーンアップに置き換えた。
status: addressed(#6)

### 2026-12-10-03 起動プロファイルをログディレクトリ作成手順と同期しなかった
date: 2026-12-10
agent: notify_server_dev
workflow: task
step: task Phase 2
issue_pr: PR #7
category: other
detected_by: reviewer
what_happened: Compose のマウント設定変更後も、リポジトリプロファイルの起動コマンドが `docker compose up` のままだった。
root_cause: 仕様に従わなかった
impact: 起動コマンドと直接起動の条件をドキュメントに反映し直した。
preventable_by: doc
improvement: 実装ドキュメントの同期時にリポジトリプロファイルのコマンドも確認する。
status: addressed(#6)

### 2026-12-10-04 変更後の実装を指す引用が一部古いままだった
date: 2026-12-10
agent: notify_server_dev
workflow: task
step: task Phase 2
issue_pr: PR #7
category: other
detected_by: reviewer
what_happened: L1 の引用範囲が、変更後の Webhook の設定や起動時の検証箇所を含んでいなかった。
root_cause: 仕様に従わなかった
impact: 引用範囲を照合し、変更箇所を指す引用を再同期した。
preventable_by: doc
improvement: 変更したファイルを参照する文書を横断検索し、引用先の行と記述の対応を照合する。
status: addressed(#6)
