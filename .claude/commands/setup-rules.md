---
description: 新規プロジェクトの動画ルール（video-production / short / long）を対話形式で確定する
argument-hint: "[short|long|both]"
---

# setup-rules

新規プロジェクトのルールを対話形式で確定する。

## 対象ルール

プロジェクト固有ルール（`.claude/rules/example/` に雛形あり）:

- `video-production.md` -- 台本・レイアウト・バズ要素
- `short.md` -- 縦型動画ルール（1080x1920）
- `long.md` -- 横型動画ルール（1920x1080）

共通ルールは既に `.claude/rules/` 直下にあるので対象外:

- `reading.md` / `voice.md` / `youtube-posting.md`

## 手順

### 1. 動画種別の確認

引数 `$ARGUMENTS` が指定されていればそれを使う。未指定の場合はユーザーに聞く:
「このプロジェクトは (a) ショートのみ (b) 横型のみ (c) 両方 のどれ？」

- `short` または (a) → `video-production.md`, `short.md` を確定対象
- `long` または (b) → `video-production.md`, `long.md` を確定対象
- `both` または (c) → 3つすべて

### 2. 各ルールを対話で確定

各対象ルールについて、以下を1ファイルずつ順に実施する。

1. `.claude/rules/example/{name}.md` の内容をユーザーに提示する
2. 「この内容で確定する？変更したい箇所は？」と聞く
3. ユーザーの回答を反映した最終版を `.claude/rules/{name}.md` に書き出す

特にファイル末尾の「## 対話で決めたい項目」を重点的に確認する。

Writeツールはmdファイル作成をブロックするフックがあるため、Bash heredoc で書き出す:

```bash
cat > .claude/rules/short.md <<'RULE_EOF'
...
RULE_EOF
```

### 3. CLAUDE.md のルール一覧を更新

`## ルール一覧` セクションを以下のように整える。

- 共通ルール3つ（reading / voice / youtube-posting）は常に記載
- 確定したプロジェクト固有ルールのみ追加

### 4. 完了報告

確定したファイル一覧と、次にやるべきこと（例: 最初の動画を作る、compositionを追加する）を案内する。

## 注意

- example ファイルは残す（後から別種別を追加する可能性があるため）
- 具体値（サイズ・FPS・尺など）は必ずユーザーに確認する
- サンプルの値をデフォルト案として提示してよい
- 対話は一気に全ルール進めず、1ルールずつ確定→次へ、の流れで進める
