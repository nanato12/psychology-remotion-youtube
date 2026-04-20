#!/usr/bin/env bash
# 動画をレンダリングする。
# 使い方: ./render.sh 001-example
#          ./render.sh  （全動画をレンダリング）

set -euo pipefail

declare -A COMPOSITIONS=(
  # 新しい動画を追加するたびにここに追記する
  # ["001-example"]=1
)

render_one() {
  local id="$1"
  if [ -z "${COMPOSITIONS[$id]:-}" ]; then
    echo "unknown id: $id" >&2
    exit 1
  fi
  local out="out/${id}.mp4"
  echo "rendering: $out"
  node render-video.mjs "$id" "$out"
}

if [ $# -gt 0 ]; then
  render_one "$1"
else
  for id in "${!COMPOSITIONS[@]}"; do
    render_one "$id"
  done
fi
