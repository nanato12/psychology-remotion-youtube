# remotion-youtube-template

Remotion + VOICEVOX で動画を自動生成し、YouTubeに投稿するためのテンプレート。

複数ジャンルの派生プロジェクトを作ることを想定している。
初回セットアップ時に `/setup-rules` コマンドでプロジェクト固有のルールを対話形式で確定する。

## 構成

- `remotion/` -- Remotionプロジェクト本体（React + TypeScript）
- `scripts/youtube_upload/` -- YouTube Data API v3 アップロードスクリプト
- `scripts/generate_image/` -- Gemini API 画像生成スクリプト
- `assets/` -- 外部アセットリポジトリ配置先（シンボリックリンクまたはclone、gitignore済み）
- `youtube/` -- YouTube投稿用ファイル（動画・サムネ・README）
- `ideas/` -- ネタ帳
- `.claude/` -- Claude Code用のルール・コマンド

## セットアップ

### 1. 依存関係

```bash
# Python
pip install -r requirements.txt

# Node.js (Remotion)
cd remotion && npm install
```

### 2. 外部アセット

素材ライブラリは別リポジトリで管理している。`assets/` 配下に配置する。

ローカルに既にある場合（シンボリックリンク）:

```bash
ln -s ~/tools/irasutoya-assets ./assets/irasutoya-assets
ln -s ~/tools/soundeffect-lab-assets ./assets/soundeffect-lab-assets
ln -s ~/tools/bgmer-assets ./assets/bgmer-assets
```

ない場合（クローン）:

```bash
git clone git@github.com:nanato12/irasutoya-assets.git ./assets/irasutoya-assets
git clone git@github.com:nanato12/soundeffect-lab-assets.git ./assets/soundeffect-lab-assets
git clone git@github.com:nanato12/bgmer-assets.git ./assets/bgmer-assets
```

### 3. 環境変数

`.env.example` をコピーして `.env` を作成し、必要な値を埋める。

```bash
cp .env.example .env
```

### 4. YouTube API 認証

`client_secret*.json` をプロジェクトルートに配置する（Google Cloud Consoleで発行）。
初回アップロード時にブラウザで認証し、`token.json` が生成される。

### 5. プロジェクト固有ルールの確定

Claude Code上で以下を実行する。

```text
/setup-rules           # 対話で種別を聞く
/setup-rules short     # ショートのみ
/setup-rules long      # 横型のみ
/setup-rules both      # 両方
```

`.claude/rules/example/` のサンプルを元に、
`.claude/rules/{video-production,short,long}.md` を対話で確定する。

## コマンド

```bash
# VOICEVOX起動（事前にDocker必要）
docker run --rm -p 50021:50021 voicevox/voicevox_engine:cpu-latest

# 音声生成
cd remotion && python generate_audio.py

# プレビュー（Remotion Studio）
cd remotion && npx remotion studio

# レンダリング
cd remotion && ./render.sh 001-example
cd remotion && ./render.sh        # 全動画をレンダリング

# YouTubeアップロード
python scripts/youtube_upload/main.py youtube/shorts/001-example
```

## 新しい動画の作り方

1. `remotion/public/videos/{id}-{english-name}/` にディレクトリ作成
2. 台本JSONを書く
3. `python remotion/generate_audio.py` で音声生成
4. `remotion/src/Root.tsx` にCompositionを追加
5. `remotion/render.sh` の `COMPOSITIONS` にIDを追加
6. `./render.sh {id}-{english-name}` でレンダリング

Composition ID は `{3桁番号}-{英語の短い説明}` 形式（例: `001-example`）。

## ルール

詳細は `.claude/CLAUDE.md` を参照。

- 共通ルール: `.claude/rules/{reading,voice,youtube-posting}.md`
- プロジェクト固有ルール: `.claude/rules/{video-production,short,long}.md`（`/setup-rules`で確定）
