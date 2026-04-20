# YouTube投稿ルール

## 動画ディレクトリ

`youtube/shorts/{id}-{name}/` または `youtube/videos/{id}-{name}/` に以下を配置:

- `video.mp4` -- レンダリング済み動画
- `thumbnail.jpg` -- サムネイル（横型は1280x720推奨、ショートは不要）
- `README.md` -- メタデータ（後述）

## README.mdテンプレート

```markdown
## タイトル
{動画タイトル、100字以内}

## 説明
{説明文}

#ハッシュタグ1 #ハッシュタグ2 #ハッシュタグ3

## 再生リスト
{再生リスト名1}
{再生リスト名2}
```

## セクション仕様

- `## タイトル` -- 1行。絵文字・【】は視認性のため可
- `## 説明` -- 複数行可。末尾に `#tag` を並べる（`scripts/youtube_upload/main.py` がタグとして抽出）
- `## 再生リスト` -- 1行1再生リスト名。存在しないものはスクリプトが自動作成する

## ハッシュタグ戦略

- 動画先頭の3つがYouTube視聴画面に表示される
- 「ジャンル」「検索ワード」「トレンド」の3軸で選ぶ
- 5-10個を目安にする
- ショートは `#Shorts` を必ず入れる

## 投稿コマンド

```bash
# 予約公開（スケジュールの次の枠に自動配置）
python scripts/youtube_upload/main.py youtube/shorts/001-example

# 即時公開
python scripts/youtube_upload/main.py youtube/shorts/001-example --public

# 日時指定
python scripts/youtube_upload/main.py youtube/shorts/001-example --at "2026-04-22T18:00:00"
```

## スケジュール枠

デフォルトの予約枠は JST 6:00 / 18:00 の1日2本。`scripts/youtube_upload/schedule.json` が最終公開日時を記録する。
