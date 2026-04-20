# 音声ルール（VOICEVOX）

## 起動

```bash
docker run --rm -p 50021:50021 voicevox/voicevox_engine:cpu-latest
```

## スピーカーIDマップ（テンプレ標準）

### 男性

| キー | キャラ | speaker_id |
| --- | --- | --- |
| narration_m | 青山龍星 | 13 |
| man1 | ずんだもん | 3 |
| man2 | 玄野武宏（喜び） | 39 |
| man3 | 白上虎太郎（ふつう） | 12 |

### 女性

| キー | キャラ | speaker_id |
| --- | --- | --- |
| narration_f | 四国めたん | 2 |
| woman1 | 春日部つむぎ | 8 |
| woman2 | 冥鳴ひまり | 14 |
| woman3 | もち子さん | 20 |
| woman4 | No.7 | 29 |

プロジェクトや動画ごとにキャラエイリアスを足してよい（例: `watame: 29` のような別名マッピング）。

## 性格マッチ

キャラクターの声質と動画設定の性格を合わせる:

- ずんだもん: 明るく元気、やや幼い
- 四国めたん: 落ち着き、お姉さん系
- 春日部つむぎ: 素直・普通の女の子
- 冥鳴ひまり: 真面目・大人しめ
- No.7: クール・プライド高め
- 青山龍星: 低音、ナレーション向き
- 玄野武宏: やや明るめの男性
- 白上虎太郎: 中性的・やわらか

## speedScale

標準は `1.4`（テンポ重視）。落ち着いた解説動画では `1.2` - `1.3` に下げる。
`generate_audio.py` の `query["speedScale"]` で制御する。

## 生成

`remotion/generate_audio.py` が `remotion/public/videos/{id}/script.json` を読み、
`audio/line_{id:03d}.wav` を出力する。既存ファイルはスキップされる。
