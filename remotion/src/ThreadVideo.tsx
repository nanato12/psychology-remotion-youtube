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

/* ── Types ── */

export type Line = {
  id: number;
  text: string;
  character: string;
  isPunchline?: boolean;
};

export type ThreadVideoProps = {
  videoId: string;
  title: string;
  titleLine2?: string;
  script: Line[];
  audioDurations: Record<number, number>;
  characterNames: Record<string, string>;
  backgroundImage: string;
  hookDurationSec?: number;
};

/* ── Constants ── */

const FPS = 30;
const POP_FRAMES = 5;

/* ── Helpers ── */

function getStartFrame(
  script: Line[],
  durations: Record<number, number>,
  lineIndex: number,
): number {
  let frame = 0;
  for (let i = 0; i < lineIndex; i++) {
    frame += Math.ceil(durations[script[i].id] * FPS);
  }
  return frame;
}

function getCurrentLineIndex(
  script: Line[],
  durations: Record<number, number>,
  contentFrame: number,
): number {
  for (let i = script.length - 1; i >= 0; i--) {
    if (contentFrame >= getStartFrame(script, durations, i)) return i;
  }
  return -1;
}

/* ── Outlined text ── */

const outlinedText = (
  size: number,
  bold: boolean = true,
): React.CSSProperties => ({
  fontSize: size,
  color: "#fff",
  fontWeight: bold ? 900 : "bold",
  lineHeight: 1.4,
  textAlign: "center" as const,
  textShadow: [
    "-6px -6px 0 #222",
    "6px -6px 0 #222",
    "-6px 6px 0 #222",
    "6px 6px 0 #222",
    "-3px 0 0 #222",
    "3px 0 0 #222",
    "0 -3px 0 #222",
    "0 3px 0 #222",
    "0 0 16px rgba(0,0,0,0.8)",
  ].join(", "),
});

/* ── Hook screen ── */

const HookScreen: React.FC<{
  title: string;
  titleLine2?: string;
}> = ({ title, titleLine2 }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const scale = spring({ frame, fps, config: { damping: 8, stiffness: 120 } });

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.5)",
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          textAlign: "center",
          padding: 40,
        }}
      >
        <div
          style={{ ...outlinedText(36), color: "#FF6B6B", marginBottom: 20 }}
        >
          【悲報】
        </div>
        <div style={outlinedText(56)}>
          {title}
          {titleLine2 && (
            <>
              <br />
              {titleLine2}
            </>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Persistent character layer ── */

const CharacterLayer: React.FC<{
  script: Line[];
  durations: Record<number, number>;
  hookDuration: number;
}> = ({ script, durations, hookDuration }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const contentFrame = frame - hookDuration;

  if (contentFrame < 0) return null;

  const currentIdx = getCurrentLineIndex(script, durations, contentFrame);
  if (currentIdx < 0) return null;

  const currentChar = script[currentIdx].character;

  let streakStartIdx = currentIdx;
  while (
    streakStartIdx > 0 &&
    script[streakStartIdx - 1].character === currentChar
  ) {
    streakStartIdx--;
  }

  const streakStartFrame =
    getStartFrame(script, durations, streakStartIdx) + hookDuration;
  const localFrame = frame - streakStartFrame;

  const charSpring = spring({
    frame: Math.max(0, localFrame),
    fps,
    config: { damping: 8, stiffness: 100 },
  });

  const floatY = interpolate(frame % 90, [0, 45, 90], [0, -8, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 80,
        left: "50%",
        transform: `translateX(-50%) scale(${charSpring}) translateY(${floatY}px)`,
        transformOrigin: "bottom center",
        zIndex: 2,
      }}
    >
      <Img
        src={staticFile(`images/${currentChar}.png`)}
        style={{
          width: 500,
          height: 500,
          objectFit: "contain",
          filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.3))",
        }}
      />
    </div>
  );
};

/* ── Text overlay ── */

const TextOverlay: React.FC<{ line: Line }> = ({ line }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();

  const textSpring = spring({
    frame,
    fps,
    config: { damping: 10, stiffness: 120 },
  });

  const isPunch = line.isPunchline ?? false;

  const shakeX = isPunch
    ? Math.sin(frame * 0.8) *
      interpolate(frame, [5, 10, 22], [0, 6, 0], {
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "80px 24px 500px",
        opacity: textSpring,
        transform: `translateX(${shakeX}px) scale(${0.9 + textSpring * 0.1})`,
        zIndex: 5,
      }}
    >
      <div style={outlinedText(isPunch ? 80 : 72)}>{line.text}</div>
    </AbsoluteFill>
  );
};

/* ── Title overlay ── */

const TitleBar: React.FC<{
  title: string;
  titleLine2?: string;
}> = ({ title, titleLine2 }) => (
  <div
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 480,
      padding: "0 24px",
      backgroundColor: "rgba(0,0,0,0.55)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    }}
  >
    <div style={{ ...outlinedText(90), color: "#FFD700", lineHeight: 1.4 }}>
      {title}
      {titleLine2 && (
        <>
          <br />
          {titleLine2}
        </>
      )}
    </div>
  </div>
);

/* ── Main composition ── */

export const ThreadVideo: React.FC<ThreadVideoProps> = ({
  videoId,
  title,
  titleLine2,
  script,
  audioDurations,
  backgroundImage,
  hookDurationSec = 3.5,
}) => {
  const frame = useCurrentFrame();
  const hookDuration = Math.ceil(hookDurationSec * FPS);
  const audioDir = `videos/${videoId}/audio`;

  const totalFrames = (() => {
    let total = hookDuration;
    for (let i = 0; i < script.length; i++) {
      total += Math.ceil(audioDurations[script[i].id] * FPS);
    }
    return total + FPS;
  })();

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#111",
        fontFamily: '"Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif',
      }}
    >
      {/* Persistent background */}
      <Img
        src={staticFile(backgroundImage)}
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: 0,
        }}
      />

      {/* Hook */}
      <Sequence from={0} durationInFrames={hookDuration}>
        <HookScreen title={title} titleLine2={titleLine2} />
        <Audio src={staticFile(`${audioDir}/title.wav`)} />
      </Sequence>
      <Sequence from={0} durationInFrames={POP_FRAMES}>
        <Audio src={staticFile(`${audioDir}/pop.wav`)} volume={0.7} />
      </Sequence>

      {/* Title bar */}
      <Sequence
        from={hookDuration}
        durationInFrames={totalFrames - hookDuration}
      >
        <TitleBar title={title} titleLine2={titleLine2} />
      </Sequence>

      {/* Persistent character */}
      <CharacterLayer
        script={script}
        durations={audioDurations}
        hookDuration={hookDuration}
      />

      {/* Text overlays */}
      {script.map((line, i) => {
        const startFrame =
          getStartFrame(script, audioDurations, i) + hookDuration;
        const duration = Math.ceil(audioDurations[line.id] * FPS);
        return (
          <Sequence
            key={`text-${line.id}`}
            from={startFrame}
            durationInFrames={duration}
          >
            <TextOverlay line={line} />
          </Sequence>
        );
      })}

      {/* Line audio */}
      {script.map((line, i) => {
        const startFrame =
          getStartFrame(script, audioDurations, i) + hookDuration;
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

      {/* Pop SFX (short, per line start) */}
      {script.map((line, i) => {
        const startFrame =
          getStartFrame(script, audioDurations, i) + hookDuration;
        return (
          <Sequence
            key={`pop-${line.id}`}
            from={startFrame}
            durationInFrames={POP_FRAMES}
          >
            <Audio src={staticFile(`${audioDir}/pop.wav`)} volume={0.7} />
          </Sequence>
        );
      })}

      {/* Progress bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 6,
          backgroundColor: "rgba(0,0,0,0.3)",
          zIndex: 20,
        }}
      >
        <div
          style={{
            width: `${(frame / totalFrames) * 100}%`,
            height: "100%",
            backgroundColor: "#FFD700",
            borderRadius: 3,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
