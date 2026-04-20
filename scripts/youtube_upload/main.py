"""YouTube動画アップロードスクリプト

README.mdからタイトル・説明文・再生リストを読み取り、
YouTube Data API v3で動画を予約公開でアップロードする。

スケジュールは schedule.json で管理し、
最終公開日時の翌日18:00（JST）に自動設定される。

使い方:
    python scripts/youtube_upload/main.py youtube/shorts/019-new-grad-leak
    python scripts/youtube_upload/main.py youtube/shorts/019-new-grad-leak --public
    python scripts/youtube_upload/main.py youtube/shorts/019-new-grad-leak --at "2026-04-20T18:00:00"
"""

import argparse
import glob
import json
import logging
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube",
]

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
TOKEN_PATH = PROJECT_ROOT / "token.json"
SCHEDULE_PATH = Path(__file__).resolve().parent / "schedule.json"

JST = timezone(timedelta(hours=9))


def find_client_secret():
    """client_secret*.json を探す"""
    pattern = str(PROJECT_ROOT / "client_secret*.json")
    files = glob.glob(pattern)
    if not files:
        logger.error("client_secret*.json が見つかりません")
        sys.exit(1)
    return files[0]


def authenticate():
    """OAuth2認証を行い、YouTube APIクライアントを返す"""
    creds = None
    if TOKEN_PATH.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_PATH), SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            client_secret = find_client_secret()
            logger.info("ブラウザで認証してください...")
            flow = InstalledAppFlow.from_client_secrets_file(client_secret, SCOPES)
            creds = flow.run_local_server(port=8080)

        with open(TOKEN_PATH, "w") as f:
            f.write(creds.to_json())
        logger.info("認証トークンを保存しました")

    return build("youtube", "v3", credentials=creds)


def load_schedule():
    """schedule.json を読み込む"""
    if SCHEDULE_PATH.exists():
        return json.loads(SCHEDULE_PATH.read_text(encoding="utf-8"))
    return {"uploads": []}


def save_schedule(schedule):
    """schedule.json を保存する"""
    SCHEDULE_PATH.write_text(
        json.dumps(schedule, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def get_next_publish_time(schedule):
    """最終公開日時の次の枠（6:00 or 18:00 JST）を返す。1日2本投稿。"""
    uploads = schedule.get("uploads", [])
    if uploads:
        last = max(u["publish_at"] for u in uploads)
        last_dt = datetime.fromisoformat(last)
        if last_dt.hour < 18:
            # 6:00枠の後 → 同日18:00
            next_dt = last_dt.replace(hour=18, minute=0, second=0, microsecond=0)
        else:
            # 18:00枠の後 → 翌日6:00
            next_dt = (last_dt + timedelta(days=1)).replace(
                hour=6, minute=0, second=0, microsecond=0
            )
    else:
        # 初回: 次の6:00 or 18:00
        now = datetime.now(JST)
        if now.hour < 6:
            next_dt = now.replace(hour=6, minute=0, second=0, microsecond=0, tzinfo=JST)
        elif now.hour < 18:
            next_dt = now.replace(hour=18, minute=0, second=0, microsecond=0, tzinfo=JST)
        else:
            next_dt = (now + timedelta(days=1)).replace(
                hour=6, minute=0, second=0, microsecond=0, tzinfo=JST
            )
    return next_dt


def parse_readme(readme_path):
    """README.mdからタイトル・説明文・再生リスト名を抽出する"""
    content = Path(readme_path).read_text(encoding="utf-8")

    title_match = re.search(r"## タイトル\s*\n+(.+)", content)
    title = title_match.group(1).strip() if title_match else ""

    desc_match = re.search(r"## 説明\s*\n+(.*?)(?=\n## )", content, re.DOTALL)
    description = desc_match.group(1).strip() if desc_match else ""

    playlist_match = re.search(r"## 再生リスト\s*\n+(.*?)$", content, re.DOTALL)
    playlists = []
    if playlist_match:
        for line in playlist_match.group(1).strip().split("\n"):
            line = line.strip()
            if line:
                playlists.append(line)

    tags = re.findall(r"#(\S+)", description)

    return {
        "title": title,
        "description": description,
        "tags": tags,
        "playlists": playlists,
    }


def get_or_create_playlist(youtube, title):
    """再生リスト名から既存のプレイリストを探すか、なければ作成する"""
    request = youtube.playlists().list(part="snippet", mine=True, maxResults=50)
    response = request.execute()

    for item in response.get("items", []):
        if item["snippet"]["title"] == title:
            logger.info("既存の再生リスト: %s (%s)", title, item["id"])
            return item["id"]

    request = youtube.playlists().insert(
        part="snippet,status",
        body={
            "snippet": {"title": title, "description": ""},
            "status": {"privacyStatus": "public"},
        },
    )
    response = request.execute()
    logger.info("再生リスト作成: %s (%s)", title, response["id"])
    return response["id"]


def add_to_playlist(youtube, playlist_id, video_id):
    """動画を再生リストに追加する"""
    youtube.playlistItems().insert(
        part="snippet",
        body={
            "snippet": {
                "playlistId": playlist_id,
                "resourceId": {"kind": "youtube#video", "videoId": video_id},
            },
        },
    ).execute()
    logger.info("再生リストに追加: %s", playlist_id)


def upload_video(youtube, video_path, metadata, privacy_status, publish_at=None):
    """動画をアップロードする"""
    body = {
        "snippet": {
            "title": metadata["title"],
            "description": metadata["description"],
            "tags": metadata["tags"],
            "categoryId": "24",  # Entertainment
        },
        "status": {
            "privacyStatus": privacy_status,
            "selfDeclaredMadeForKids": False,
        },
    }

    if publish_at:
        body["status"]["publishAt"] = publish_at

    media = MediaFileUpload(
        video_path,
        mimetype="video/mp4",
        resumable=True,
        chunksize=10 * 1024 * 1024,
    )

    request = youtube.videos().insert(
        part="snippet,status",
        body=body,
        media_body=media,
    )

    logger.info("アップロード開始: %s", video_path)
    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            logger.info("  進捗: %d%%", int(status.progress() * 100))

    video_id = response["id"]
    logger.info("アップロード完了: https://youtube.com/watch?v=%s", video_id)
    return video_id


def main():
    parser = argparse.ArgumentParser(description="YouTube動画アップロード")
    parser.add_argument(
        "dir", help="動画ディレクトリ (例: youtube/shorts/019-new-grad-leak)"
    )
    parser.add_argument(
        "--public", action="store_true", help="即時公開（スケジュールなし）"
    )
    parser.add_argument(
        "--at", help="公開日時を手動指定 (例: 2026-04-20T18:00:00)"
    )
    args = parser.parse_args()

    video_dir = Path(args.dir)
    video_path = video_dir / "video.mp4"
    readme_path = video_dir / "README.md"

    if not video_path.exists():
        logger.error("video.mp4 が見つかりません: %s", video_path)
        sys.exit(1)
    if not readme_path.exists():
        logger.error("README.md が見つかりません: %s", readme_path)
        sys.exit(1)

    # README解析
    metadata = parse_readme(readme_path)
    logger.info("タイトル: %s", metadata["title"])
    logger.info("タグ: %s", ", ".join(metadata["tags"][:5]))
    logger.info("再生リスト: %s", ", ".join(metadata["playlists"]))

    # スケジュール読み込み
    schedule = load_schedule()

    # 重複チェック
    dir_name = str(video_dir)
    for u in schedule["uploads"]:
        if u["dir"] == dir_name:
            logger.error("この動画は既にアップロード済みです: %s", dir_name)
            logger.error("  video_id: %s", u["video_id"])
            logger.error("  publish_at: %s", u["publish_at"])
            sys.exit(1)

    # 認証
    youtube = authenticate()

    # 公開設定
    if args.public:
        privacy = "public"
        publish_at_str = None
        publish_at_display = "即時公開"
    elif args.at:
        privacy = "private"
        publish_at_dt = datetime.fromisoformat(args.at)
        if publish_at_dt.tzinfo is None:
            publish_at_dt = publish_at_dt.replace(tzinfo=JST)
        publish_at_str = publish_at_dt.isoformat()
        publish_at_display = publish_at_str
    else:
        privacy = "private"
        publish_at_dt = get_next_publish_time(schedule)
        publish_at_str = publish_at_dt.isoformat()
        publish_at_display = publish_at_str

    logger.info("公開設定: %s", publish_at_display)

    # アップロード
    video_id = upload_video(
        youtube, str(video_path), metadata, privacy, publish_at_str
    )

    # 再生リストに追加
    for playlist_name in metadata["playlists"]:
        try:
            playlist_id = get_or_create_playlist(youtube, playlist_name)
            add_to_playlist(youtube, playlist_id, video_id)
        except Exception as e:
            logger.warning("再生リスト追加失敗 (%s): %s", playlist_name, e)

    # スケジュールに記録
    schedule["uploads"].append(
        {
            "dir": dir_name,
            "url": f"https://youtube.com/watch?v={video_id}",
            "publish_at": publish_at_str or datetime.now(JST).isoformat(),
        }
    )
    save_schedule(schedule)
    logger.info("スケジュール記録済み: schedule.json")

    logger.info("完了: https://youtube.com/watch?v=%s", video_id)


if __name__ == "__main__":
    main()
