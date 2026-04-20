"""台本JSONから各セリフの音声をVOICEVOXで生成する。

VOICEVOXエンジンが localhost:50021 で起動している必要がある。
起動方法:
    docker run --rm -p 50021:50021 voicevox/voicevox_engine:cpu-latest
"""

import json
import logging
import sys
from pathlib import Path

import requests

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

SCRIPT_DIR = Path(__file__).resolve().parent
SCRIPT_PATH = SCRIPT_DIR / "public" / "script.json"
AUDIO_DIR = SCRIPT_DIR / "public" / "audio"

VOICEVOX_URL = "http://localhost:50021"

# VOICEVOX speaker IDs (動画制作ルール参照: .claude/rules/video-production.md)
VOICE_MAP: dict[str, int] = {
    # 男性
    "narration_m": 13,  # 青山龍星（ノーマル）
    "man1": 3,          # 話者1: ずんだもん（ノーマル）
    "man2": 39,         # 話者3: 玄野武宏（喜び）
    "man3": 12,         # 話者4: 白上虎太郎（ふつう）
    # 女性
    "narration_f": 2,   # 四国めたん（ノーマル）
    "woman1": 8,        # 話者2: 春日部つむぎ（ノーマル）
    "woman2": 14,       # 話者5: 冥鳴ひまり（ノーマル）
    "woman3": 20,       # 話者6: もち子さん（ノーマル）
    "woman4": 29,       # 話者7: No.7（ノーマル）
    # 動画ごとのキャラエイリアス（性格に合わせて追加する）
    # 例: "metan": 2, "zundamon": 3,
}


def check_voicevox() -> bool:
    """VOICEVOXエンジンの起動を確認する。"""
    try:
        r = requests.get(f"{VOICEVOX_URL}/version", timeout=5)
        logger.info("VOICEVOX version: %s", r.text)
        return True
    except requests.ConnectionError:
        return False


def generate_tts(
    text: str,
    speaker_id: int,
    output_path: Path,
) -> None:
    """VOICEVOXでテキストから音声を生成しWAVファイルとして保存する。

    Args:
        text: 読み上げテキスト
        speaker_id: VOICEVOXスピーカーID
        output_path: 出力ファイルパス
    """
    # 改行をスペースに変換
    clean_text = text.replace("\n", "。")

    # 音声クエリ生成
    query_resp = requests.post(
        f"{VOICEVOX_URL}/audio_query",
        params={"text": clean_text, "speaker": speaker_id},
        timeout=30,
    )
    query_resp.raise_for_status()
    query = query_resp.json()

    # テンポよく読み上げ
    query["speedScale"] = 1.4

    # 音声合成
    synth_resp = requests.post(
        f"{VOICEVOX_URL}/synthesis",
        params={"speaker": speaker_id},
        json=query,
        timeout=60,
    )
    synth_resp.raise_for_status()

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(synth_resp.content)

    logger.info("保存: %s", output_path.name)


if not check_voicevox():
    logger.error(
        "VOICEVOXエンジンが起動していません。"
        "以下のコマンドで起動してください:\n"
        "  docker run --rm -p 50021:50021 "
        "voicevox/voicevox_engine:cpu-latest"
    )
    sys.exit(1)

script_data = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
AUDIO_DIR.mkdir(parents=True, exist_ok=True)

for item in script_data:
    speaker = VOICE_MAP.get(item["character"], 3)
    output = AUDIO_DIR / f"line_{item['id']:03d}.wav"

    if output.exists():
        logger.info("スキップ（既存）: %s", output.name)
        continue

    # `reading` があれば読み上げ用テキストとして使う（漢字の誤読対策）
    tts_text = item.get("reading") or item["text"]

    logger.info(
        "生成中: line_%03d (speaker=%d) - %s",
        item["id"],
        speaker,
        item["text"][:30],
    )
    generate_tts(tts_text, speaker, output)

logger.info("全音声の生成が完了しました")
