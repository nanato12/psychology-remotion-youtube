import { Composition } from "remotion";
import { ThreadVideo } from "./ThreadVideo";
import type { ThreadVideoProps, Line } from "./ThreadVideo";
import { TalkVideo } from "./TalkVideo";
import type { TalkVideoProps, TalkLine } from "./TalkVideo";

const FPS = 30;

function calcTotalFrames(
  script: { id: number }[],
  durations: Record<number, number>,
  hookSec: number,
): number {
  const hookFrames = Math.ceil(hookSec * FPS);
  let total = hookFrames;
  for (const line of script) {
    total += Math.ceil(durations[line.id] * FPS);
  }
  return total + FPS;
}

export const RemotionRoot: React.FC = () => {
  return <>{/* 新しい動画の Composition をここに追加する */}</>;
};
