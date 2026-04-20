# CLAUDE.md

## プロジェクト概要

Remotionを使ったショート動画・横型動画の自動生成テンプレートプロジェクト。
VOICEVOX音声 + いらすとや素材で対話動画を作成し、YouTubeに投稿するパイプライン。

## ルール一覧

### 共通ルール（どのプロジェクトでも有効）

- [音声ルール（VOICEVOX）](rules/voice.md) -- キャラ設定・speaker_id・性格マッチ
- [読み方ルール](rules/reading.md) -- VOICEVOXの誤読対策・reading指定
- [YouTube投稿ルール](rules/youtube-posting.md) -- README・説明文テンプレ・ハッシュタグ

### プロジェクト固有ルール（`/setup-rules` で確定）

サンプルは `.claude/rules/example/` にあり、初回セットアップ時に `/setup-rules` コマンドで対話形式に確定する。

- `rules/video-production.md` -- 台本・レイアウト・バズ要素
- `rules/short.md` -- 縦型（1080x1920）固有のルール（ショート動画を作る場合）
- `rules/long.md` -- 横型（1920x1080）固有のルール（横型動画を作る場合）

## 初回セットアップ

新規プロジェクトで以下のコマンドを実行する:

```text
/setup-rules           # 対話で種別を聞く
/setup-rules short     # ショートのみ
/setup-rules long      # 横型のみ
/setup-rules both      # 両方
```

## ディレクトリ構成

- `remotion/` -- Remotionプロジェクト本体
  - `src/` -- Reactコンポーネント（テンプレート）
  - `public/videos/{id}-{english-name}/` -- 動画ごとの音声・画像・SFX・BGM
  - `public/images/` -- キャラ画像・背景画像
- `assets/` -- 外部アセットリポジトリ配置先（シンボリックリンクまたはclone、gitignore済み）
- `scripts/` -- ユーティリティスクリプト
  - `youtube_upload/` -- YouTube Data API v3 アップロードスクリプト
  - `generate_image/` -- Gemini API 画像生成スクリプト
- `youtube/` -- YouTube投稿用ファイル（動画・サムネ・README）
- `ideas/` -- ネタ帳

## 外部アセット

素材ライブラリは別リポジトリで管理。ローカルに既にある場合はシンボリックリンクで接続する。

| アセット | Git | 内容 |
| --- | --- | --- |
| いらすとや素材 | `git@github.com:nanato12/irasutoya-assets.git` | キャラ・リアクション画像 |
| 効果音素材 | `git@github.com:nanato12/soundeffect-lab-assets.git` | SFX（ドン、ショック等） |
| BGM素材 | `git@github.com:nanato12/bgmer-assets.git` | フリーBGM |

### セットアップ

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

`.gitignore` でこれらは除外済み。

## コマンド

```bash
# VOICEVOX起動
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

Composition ID は `{3桁番号}-{英語の短い説明}` 形式（例: `001-example`）。
`render.sh` の `COMPOSITIONS` マップに追記する。

## 新しい動画の作り方

1. `remotion/public/videos/{id}-{english-name}/` にディレクトリ作成
2. `remotion/public/script.json` に台本を書く
3. `python generate_audio.py` で音声生成
4. `remotion/src/Root.tsx` にCompositionを追加
5. `render.sh` の `COMPOSITIONS` にIDを追加
6. `./render.sh {id}-{english-name}` でレンダリング

## VOICEVOX 音声設定

詳細は `.claude/rules/voice.md` を参照。

### 男性

| スクリプト上のキー | 役割 | キャラ | speaker_id |
| -------- | ---- | ---------- | ---------- |
| narration_m | ナレーション男 | 青山龍星 | 13 |
| man1 | 話者1（スレ主） | ずんだもん | 3 |
| man2 | 話者3 | 玄野武宏 | 39 |
| man3 | 話者4 | 白上虎太郎 | 12 |

### 女性

| スクリプト上のキー | 役割 | キャラ | speaker_id |
| -------- | ---- | ---------- | ---------- |
| narration_f | ナレーション女 | 四国めたん | 2 |
| woman1 | 話者2 | 春日部つむぎ | 8 |
| woman2 | 話者5 | 冥鳴ひまり | 14 |
| woman3 | 話者6 | もち子さん | 20 |
| woman4 | 話者7 | No.7 | 29 |
