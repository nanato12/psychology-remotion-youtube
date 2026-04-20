"""動画用説明画像生成スクリプト

Gemini API（Nano Banana Pro）を使用して説明画像を生成する。

使い方:
    python main.py "プロンプト" --output out.png
    python main.py "プロンプト" --output out.png --aspect 16:9 --size 2K
    python main.py "プロンプト" --image ref.jpg --output out.png
"""

import argparse
import io
import os
import sys

from google import genai
from google.genai import types
from PIL import Image

# ココナラ推奨サムネイルサイズ（横:縦 = 6:5）
COCONALA_WIDTH = 1220
COCONALA_HEIGHT = 1016

# 利用可能なアスペクト比
VALID_ASPECTS = [
    "1:1",
    "2:3",
    "3:2",
    "3:4",
    "4:3",
    "4:5",
    "5:4",
    "9:16",
    "16:9",
    "21:9",
]

# 利用可能な画像サイズ
VALID_SIZES = ["1K", "2K", "4K"]

# 出力ディレクトリ
OUTPUT_BASE = "出品予定"


def load_env(env_path=None):
    """リポジトリルートの.envファイルからAPIキーを読み込み"""
    if env_path is None:
        env_path = os.path.join(os.path.dirname(__file__), "..", "..", ".env")

    if os.path.exists(env_path):
        with open(env_path) as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip())


def generate_image(
    client, prompt, aspect_ratio="5:4", image_size="2K", images=None
):
    """Gemini APIで画像を1枚生成（参照画像がある場合は画像編集）"""
    # contentsを構築: テキストプロンプト + 参照画像
    if images:
        contents = [prompt] + images
    else:
        contents = prompt

    response = client.models.generate_content(
        model="gemini-3-pro-image-preview",
        contents=contents,
        config=types.GenerateContentConfig(
            response_modalities=["IMAGE"],
            image_config=types.ImageConfig(
                aspect_ratio=aspect_ratio,
                image_size=image_size,
            ),
        ),
    )

    for part in response.parts:
        if part.inline_data is not None:
            image_bytes = part.inline_data.data
            image = Image.open(io.BytesIO(image_bytes))
            return image

    # 画像が生成されなかった場合
    for part in response.parts:
        if part.text:
            print(f"  レスポンス: {part.text}", file=sys.stderr)
    return None


def resize_for_coconala(image):
    """ココナラ推奨サイズ（1220x1016px）にリサイズ"""
    if image.size == (COCONALA_WIDTH, COCONALA_HEIGHT):
        return image

    print(
        f"  リサイズ: {image.size[0]}x{image.size[1]} → {COCONALA_WIDTH}x{COCONALA_HEIGHT}",
        file=sys.stderr,
    )
    return image.resize((COCONALA_WIDTH, COCONALA_HEIGHT), Image.LANCZOS)


def load_images(image_paths):
    """参照画像をPIL.Imageオブジェクトとして読み込み"""
    images = []
    for path in image_paths:
        if not os.path.exists(path):
            print(
                f"エラー: 画像ファイルが見つかりません: {path}",
                file=sys.stderr,
            )
            sys.exit(1)
        img = Image.open(path)
        images.append(img)
        print(
            f"  参照画像: {path} ({img.size[0]}x{img.size[1]}px)",
            file=sys.stderr,
        )
    return images


def main():
    parser = argparse.ArgumentParser(
        description="ココナラサムネイル画像生成スクリプト"
    )
    parser.add_argument("prompt", help="画像生成プロンプト")
    parser.add_argument(
        "service_name",
        nargs="?",
        default=None,
        help="サービス名（出品予定/{サービス名}/サムネイル/候補/ に保存）",
    )
    parser.add_argument(
        "--count", "-n", type=int, default=3, help="生成枚数（デフォルト: 3）"
    )
    parser.add_argument(
        "--aspect",
        default="5:4",
        choices=VALID_ASPECTS,
        help="アスペクト比（デフォルト: 5:4）",
    )
    parser.add_argument(
        "--size",
        default="2K",
        choices=VALID_SIZES,
        help="画像サイズ（デフォルト: 2K）",
    )
    parser.add_argument(
        "--no-resize", action="store_true", help="ココナラ用リサイズを無効化"
    )
    parser.add_argument(
        "--image",
        action="append",
        default=None,
        help="参照画像パス（複数指定可）",
    )
    parser.add_argument(
        "--output", "-o", default=None, help="出力ファイルパス（直接指定）"
    )

    args = parser.parse_args()

    # --output未指定時はservice_nameが必須
    if args.output is None and args.service_name is None:
        parser.error("service_nameまたは--outputを指定してください")

    load_env()

    api_key = os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        print("エラー: GOOGLE_API_KEYが設定されていません。", file=sys.stderr)
        print(
            ".envファイルまたは環境変数にAPIキーを設定してください。",
            file=sys.stderr,
        )
        sys.exit(1)

    client = genai.Client(api_key=api_key)

    # 参照画像の読み込み
    input_images = None
    if args.image:
        print("参照画像読み込み中...", file=sys.stderr)
        input_images = load_images(args.image)
        print(file=sys.stderr)

    # --output指定時: 単一画像を直接出力
    if args.output:
        output_path = args.output
        output_dir = os.path.dirname(output_path)
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        print("画像生成開始", file=sys.stderr)
        print(f"  プロンプト: {args.prompt[:80]}...", file=sys.stderr)
        print(f"  アスペクト比: {args.aspect}", file=sys.stderr)
        print(f"  画像サイズ: {args.size}", file=sys.stderr)
        print(f"  出力先: {output_path}", file=sys.stderr)
        print(file=sys.stderr)

        print("生成中...", file=sys.stderr)
        image = generate_image(
            client,
            args.prompt,
            aspect_ratio=args.aspect,
            image_size=args.size,
            images=input_images,
        )

        if image is None:
            print("エラー: 画像の生成に失敗しました", file=sys.stderr)
            sys.exit(1)

        print(
            f"  生成完了: {image.size[0]}x{image.size[1]}px", file=sys.stderr
        )

        if not args.no_resize:
            image = resize_for_coconala(image)

        # 拡張子に応じてフォーマットを決定
        ext = os.path.splitext(output_path)[1].lower()
        if ext == ".png":
            image.save(output_path, "PNG")
        else:
            image.save(output_path, "JPEG", quality=95)
        print(f"  保存: {output_path}", file=sys.stderr)
        print("\n完了", file=sys.stderr)
        return

    # サービス名指定時: 複数枚をディレクトリに出力（従来の動作）
    output_dir = os.path.join(
        OUTPUT_BASE, args.service_name, "サムネイル", "候補"
    )
    os.makedirs(output_dir, exist_ok=True)

    print("サムネイル生成開始", file=sys.stderr)
    print(f"  サービス名: {args.service_name}", file=sys.stderr)
    print(f"  プロンプト: {args.prompt[:80]}...", file=sys.stderr)
    print(f"  生成枚数: {args.count}", file=sys.stderr)
    print(f"  アスペクト比: {args.aspect}", file=sys.stderr)
    print(f"  画像サイズ: {args.size}", file=sys.stderr)
    print(f"  出力先: {output_dir}/", file=sys.stderr)
    print(file=sys.stderr)

    success = 0
    for i in range(1, args.count + 1):
        print(f"[{i}/{args.count}] 生成中...", file=sys.stderr)

        image = generate_image(
            client,
            args.prompt,
            aspect_ratio=args.aspect,
            image_size=args.size,
            images=input_images,
        )

        if image is None:
            print(f"[{i}/{args.count}] 失敗 - スキップ", file=sys.stderr)
            continue

        print(
            f"  生成完了: {image.size[0]}x{image.size[1]}px", file=sys.stderr
        )

        if not args.no_resize:
            image = resize_for_coconala(image)

        output_path = os.path.join(output_dir, f"thumbnail_{i}.jpg")
        image.save(output_path, "JPEG", quality=95)
        print(f"  保存: {output_path}", file=sys.stderr)
        success += 1

    print(f"\n完了: {success}/{args.count}枚 生成成功", file=sys.stderr)
    print(f"保存先: {output_dir}/", file=sys.stderr)


if __name__ == "__main__":
    main()
