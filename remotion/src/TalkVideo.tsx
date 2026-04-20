import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  interpolate,
  spring,
  useVideoConfig,
} from "remotion";

export type TalkLine = {
  id: number;
  text: string;
  reading?: string;
  character: string; // "zundamon" | "metan" | "narration_m" | ...
  image?: string; // explanation image filename (without ext), shown in center
  comment?: boolean; // anonymous net comment style (no character shown)
  imageClear?: boolean; // clear the current explanation image at this line
  isPunchline?: boolean; // punch line effect (shake + zoom)
  sfx?: string; // sound effect filename (with ext), played at line start
  sfxVolume?: number; // 0-1, default 0.5
};

export type TalkVideoProps = {
  videoId: string;
  title: string;
  script: TalkLine[];
  audioDurations: Record<number, number>;
  thumbnail?: string; // filename in public/images/, shown for 3sec at start
  thumbnailSfx?: string; // sfx filename in videos/{id}/sfx/, played with thumbnail
  bgm?: string; // bgm filename in videos/{id}/bgm/
  bgmVolume?: number; // 0-1, default 0.06
};

const FPS = 30;
const POP_FRAMES = 5;

function getStartFrame(
  script: TalkLine[],
  durations: Record<number, number>,
  lineIndex: number,
): number {
  let frame = 0;
  for (let i = 0; i < lineIndex; i++) {
    frame += Math.ceil(durations[script[i].id] * FPS);
  }
  return frame;
}

function isNarration(character: string): boolean {
  return character.startsWith("narration");
}

// Chapter cards are narration lines starting with "Chapter"
function isChapter(line: TalkLine): boolean {
  return isNarration(line.character) && line.text.startsWith("Chapter");
}

const outlined = (size: number, color = "#fff"): React.CSSProperties => ({
  fontSize: size,
  color,
  fontWeight: 900,
  lineHeight: 1.5,
  textAlign: "center" as const,
  textShadow: [
    "-5px -5px 0 #222",
    "5px -5px 0 #222",
    "-5px 5px 0 #222",
    "5px 5px 0 #222",
    "-3px 0 0 #222",
    "3px 0 0 #222",
    "0 -3px 0 #222",
    "0 3px 0 #222",
    "0 0 12px rgba(0,0,0,0.85)",
  ].join(", "),
  whiteSpace: "pre-line" as const,
});

// ── Characters (left: metan, right: zundamon) ──────────────────────────────
const CharacterStage: React.FC<{
  currentChar: string;
  isComment?: boolean;
  isVertical?: boolean;
}> = ({ currentChar, isComment, isVertical }) => {
  const dimBoth = isComment || isNarration(currentChar);
  const activeLeft = !dimBoth && currentChar === "metan";
  const activeRight = !dimBoth && currentChar === "zundamon";

  if (isVertical) {
    // Vertical (shorts): face icons only, positioned beside the speech bubble
    return (
      <>
        <div
          style={{
            position: "absolute",
            bottom: 360,
            left: 40,
            width: 120,
            height: 120,
            borderRadius: "50%",
            overflow: "hidden",
            border: activeLeft ? "4px solid #ff69b4" : "4px solid #555",
            opacity: activeLeft ? 1 : 0.4,
            zIndex: 8,
          }}
        >
          <Img
            src={staticFile("images/metan_face.png")}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            bottom: 360,
            right: 40,
            width: 120,
            height: 120,
            borderRadius: "50%",
            overflow: "hidden",
            border: activeRight ? "4px solid #7cfc00" : "4px solid #555",
            opacity: activeRight ? 1 : 0.4,
            zIndex: 8,
          }}
        >
          <Img
            src={staticFile("images/zundamon_face.png")}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      </>
    );
  }

  // Horizontal: full body
  return (
    <>
      {/* Metan (left) */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 80,
          height: 900,
          display: "flex",
          alignItems: "flex-end",
          filter: activeLeft ? "none" : "brightness(0.55) saturate(0.6)",
          transform: activeLeft ? "scale(1.02)" : "scale(0.96)",
          transformOrigin: "bottom center",
          transition: "none",
          zIndex: 2,
        }}
      >
        <Img
          src={staticFile("images/metan.png")}
          style={{ height: "100%", width: "auto", objectFit: "contain" }}
        />
      </div>

      {/* Zundamon (right) */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          right: 200,
          height: 900,
          display: "flex",
          alignItems: "flex-end",
          filter: activeRight ? "none" : "brightness(0.55) saturate(0.6)",
          transform: activeRight ? "scale(1.02)" : "scale(0.96)",
          transformOrigin: "bottom center",
          zIndex: 2,
        }}
      >
        <Img
          src={staticFile("images/zundamon.png")}
          style={{ height: "100%", width: "auto", objectFit: "contain" }}
        />
      </div>
    </>
  );
};

// ── Speech bubble (for metan / zundamon lines) ────────────────────────────
const SpeechBubble: React.FC<{ line: TalkLine }> = ({ line }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const s = spring({ frame, fps, config: { damping: 12, stiffness: 140 } });
  const isMetan = line.character === "metan";
  const isZunda = line.character === "zundamon";
  if (!isMetan && !isZunda) return null;

  // Bubble is wide & sits in the lower-middle area, tail points to the speaking character side
  const left = isMetan ? 360 : 200;
  const right = isZunda ? 360 : 200;
  const tailOnLeft = isMetan; // tail points left (toward Metan on left side)

  return (
    <div
      style={{
        position: "absolute",
        bottom: 120,
        left,
        right,
        zIndex: 5,
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px) scale(${0.92 + s * 0.08})`,
      }}
    >
      <div
        style={{
          position: "relative",
          backgroundColor: "#fff",
          borderRadius: 36,
          padding: "44px 64px",
          border: "6px solid #222",
          boxShadow: "0 16px 48px rgba(0,0,0,0.5)",
          minHeight: 220,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            fontSize: 54,
            fontWeight: 700,
            color: "#222",
            lineHeight: 1.6,
            whiteSpace: "pre-line",
            textAlign: "center",
            width: "100%",
          }}
        >
          {line.text}
        </div>
        {/* tail (upward, biased toward the speaking character side) */}
        <div
          style={{
            position: "absolute",
            top: -42,
            left: tailOnLeft ? 40 : undefined,
            right: tailOnLeft ? undefined : 40,
            width: 0,
            height: 0,
            borderLeft: "30px solid transparent",
            borderRight: "30px solid transparent",
            borderBottom: "44px solid #222",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: -32,
            left: tailOnLeft ? 46 : undefined,
            right: tailOnLeft ? undefined : 46,
            width: 0,
            height: 0,
            borderLeft: "24px solid transparent",
            borderRight: "24px solid transparent",
            borderBottom: "36px solid #fff",
            marginLeft: tailOnLeft ? 6 : undefined,
            marginRight: tailOnLeft ? undefined : 6,
          }}
        />
      </div>
    </div>
  );
};

// ── Narration banner ──────────────────────────────────────────────────────
const NarrationBanner: React.FC<{ line: TalkLine }> = ({ line }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const s = spring({ frame, fps, config: { damping: 12, stiffness: 130 } });
  const chapter = isChapter(line);

  if (chapter) {
    return (
      <AbsoluteFill
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(0,0,0,0.72)",
          zIndex: 6,
        }}
      >
        <div
          style={{
            ...outlined(128, "#FFD700"),
            transform: `scale(${s})`,
            padding: 60,
          }}
        >
          {line.text}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        bottom: 120,
        left: 180,
        right: 180,
        zIndex: 6,
        opacity: s,
        transform: `translateY(${(1 - s) * 20}px)`,
        backgroundColor: "rgba(0,0,0,0.72)",
        borderRadius: 28,
        padding: "36px 56px",
        border: "4px solid #FFD700",
      }}
    >
      <div style={outlined(56)}>{line.text}</div>
    </div>
  );
};

// ── Title bar (top) ───────────────────────────────────────────────────────
const TitleBar: React.FC<{ title: string }> = ({ title }) => (
  <div
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 120,
      backgroundColor: "rgba(0,0,0,0.8)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
      borderBottom: "4px solid #FFD700",
    }}
  >
    <div style={{ ...outlined(60, "#FFD700"), letterSpacing: 2 }}>{title}</div>
  </div>
);

// ── Net comment (anonymous style) ─────────────────────────────────────────
const NetComment: React.FC<{ line: TalkLine }> = ({ line }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const s = spring({ frame, fps, config: { damping: 10, stiffness: 160 } });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 140,
        left: 200,
        right: 200,
        zIndex: 7,
        opacity: s,
        transform: `translateX(${(1 - s) * 60}px)`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(30, 30, 50, 0.88)",
          borderLeft: "6px solid #4fc3f7",
          borderRadius: "0 16px 16px 0",
          padding: "32px 48px",
        }}
      >
        <div
          style={{
            fontSize: 48,
            fontWeight: 700,
            color: "#fff",
            lineHeight: 1.5,
            whiteSpace: "pre-line",
          }}
        >
          {line.text}
        </div>
      </div>
    </div>
  );
};

// ── Explanation image (center, behind bubbles) ───────────────────────────
const ExplanationImage: React.FC<{ videoId: string; imageName: string }> = ({
  videoId,
  imageName,
}) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });

  return (
    <div
      style={{
        position: "absolute",
        top: 140,
        left: "50%",
        transform: `translateX(-50%) scale(${0.9 + s * 0.1})`,
        width: 900,
        height: 440,
        zIndex: 3,
        opacity: s,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Img
        src={staticFile(`videos/${videoId}/images/${imageName}.png`)}
        style={{
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          borderRadius: 20,
          boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
        }}
      />
    </div>
  );
};

// ── Source credits (bottom) ───────────────────────────────────────────────
const SourceCredit: React.FC = () => (
  <div
    style={{
      position: "absolute",
      bottom: 12,
      left: 24,
      zIndex: 8,
      color: "rgba(255,255,255,0.75)",
      fontSize: 20,
    }}
  >
    出典: Yahoo!ニュース / 週刊女性PRIME / 時事ドットコム / 京都新聞 ほか
  </div>
);

// ── Main ──────────────────────────────────────────────────────────────────
export const TalkVideo: React.FC<TalkVideoProps> = ({
  videoId,
  title,
  script,
  audioDurations,
  thumbnail,
  thumbnailSfx,
  bgm,
  bgmVolume = 0.06,
}) => {
  const frame = useCurrentFrame();
  const { width: vWidth, height: vHeight } = useVideoConfig();
  const isVertical = vHeight > vWidth;
  const audioDir = `videos/${videoId}/audio`;

  const THUMB_FRAMES = thumbnail ? 3 * FPS : 0; // 3sec thumbnail at start
  const ENDCARD_FRAMES = isVertical ? 0 : 10 * FPS; // 10sec endcard for horizontal only
  const totalFrames = (() => {
    let total = 0;
    for (let i = 0; i < script.length; i++) {
      total += Math.ceil(audioDurations[script[i].id] * FPS);
    }
    return total + FPS + THUMB_FRAMES + ENDCARD_FRAMES;
  })();

  // Find current line (offset by thumbnail duration)
  const contentFrame = frame - THUMB_FRAMES;
  let currentIdx = -1;
  let acc = 0;
  for (let i = 0; i < script.length; i++) {
    const d = Math.ceil(audioDurations[script[i].id] * FPS);
    if (contentFrame >= acc && contentFrame < acc + d) {
      currentIdx = i;
      break;
    }
    acc += d;
  }
  const currentLine = currentIdx >= 0 ? script[currentIdx] : null;

  return (
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg, #1a1a2e 0%, #16213e 50%, #1a1a2e 100%)",
        fontFamily: '"Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif',
      }}
    >
      {/* BGM (whole video, low volume) */}
      {bgm && (
        <Audio
          src={staticFile(`videos/${videoId}/bgm/${bgm}`)}
          volume={bgmVolume}
        />
      )}

      {/* Thumbnail (first 3 seconds) */}
      {thumbnail && (
        <Sequence from={0} durationInFrames={THUMB_FRAMES}>
          <AbsoluteFill style={{ zIndex: 20 }}>
            <Img
              src={staticFile(`images/${thumbnail}`)}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </AbsoluteFill>
          {thumbnailSfx && (
            <Audio
              src={staticFile(`videos/${videoId}/sfx/${thumbnailSfx}`)}
              volume={0.4}
            />
          )}
        </Sequence>
      )}

      {/* Title bar */}
      <TitleBar title={title} />

      {/* Characters */}
      <CharacterStage
        currentChar={currentLine?.character ?? ""}
        isComment={currentLine?.comment}
        isVertical={isVertical}
      />

      {/* Explanation images (persist until next image or chapter) */}
      {script.map((line, i) => {
        if (!line.image) return null;
        const startFrame =
          getStartFrame(script, audioDurations, i) + THUMB_FRAMES;
        // Find end: next image line or next chapter line, whichever comes first
        let endFrame = totalFrames - ENDCARD_FRAMES;
        for (let j = i + 1; j < script.length; j++) {
          if (script[j].image || isChapter(script[j]) || script[j].imageClear) {
            endFrame = getStartFrame(script, audioDurations, j) + THUMB_FRAMES;
            break;
          }
        }
        const duration = endFrame - startFrame;
        return (
          <Sequence
            key={`img-${line.id}`}
            from={startFrame}
            durationInFrames={Math.max(duration, FPS)}
          >
            <ExplanationImage videoId={videoId} imageName={line.image} />
            <Sequence from={0} durationInFrames={POP_FRAMES}>
              <Audio
                src={staticFile(`videos/${videoId}/audio/pop.wav`)}
                volume={0.5}
              />
            </Sequence>
          </Sequence>
        );
      })}

      {/* Speech bubble / Narration for current line */}
      {script.map((line, i) => {
        const startFrame =
          getStartFrame(script, audioDurations, i) + THUMB_FRAMES;
        const duration = Math.ceil(audioDurations[line.id] * FPS);
        return (
          <Sequence
            key={`text-${line.id}`}
            from={startFrame}
            durationInFrames={duration}
          >
            {line.comment ? (
              <NetComment line={line} />
            ) : isNarration(line.character) ? (
              <NarrationBanner line={line} />
            ) : (
              <SpeechBubble line={line} />
            )}
          </Sequence>
        );
      })}

      {/* Audio */}
      {script.map((line, i) => {
        const startFrame =
          getStartFrame(script, audioDurations, i) + THUMB_FRAMES;
        return (
          <Sequence
            key={`audio-${line.id}`}
            from={startFrame}
            durationInFrames={Math.ceil(audioDurations[line.id] * FPS)}
          >
            <Audio
              src={staticFile(
                `${audioDir}/line_${String(line.id).padStart(3, "0")}.wav`,
              )}
            />
          </Sequence>
        );
      })}

      {/* Sound effects */}
      {script.map((line, i) => {
        if (!line.sfx) return null;
        const startFrame =
          getStartFrame(script, audioDurations, i) + THUMB_FRAMES;
        return (
          <Sequence
            key={`sfx-${line.id}`}
            from={startFrame}
            durationInFrames={Math.min(
              90,
              Math.ceil(audioDurations[line.id] * FPS),
            )}
          >
            <Audio
              src={staticFile(`videos/${videoId}/sfx/${line.sfx}`)}
              volume={line.sfxVolume ?? 0.5}
            />
          </Sequence>
        );
      })}

      {/* Endcard (horizontal only, last 5 seconds) */}
      {ENDCARD_FRAMES > 0 && (
        <Sequence
          from={totalFrames - ENDCARD_FRAMES}
          durationInFrames={ENDCARD_FRAMES}
        >
          <AbsoluteFill style={{ zIndex: 15 }}>
            <Img
              src={staticFile("images/endcard.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </AbsoluteFill>
          <Audio src={staticFile("images/endcard_bgm.mp3")} volume={0.3} />
        </Sequence>
      )}

      <SourceCredit />

      {/* Progress bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 6,
          backgroundColor: "rgba(0,0,0,0.35)",
          zIndex: 20,
        }}
      >
        <div
          style={{
            width: `${(frame / totalFrames) * 100}%`,
            height: "100%",
            backgroundColor: "#FFD700",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
