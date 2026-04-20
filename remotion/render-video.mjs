import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "path";

const compositionId = process.argv[2];
if (!compositionId) {
  console.error("Usage: node render-video.mjs <compositionId> [output]");
  process.exit(1);
}

const outputFile = process.argv[3] || `out/${compositionId}.mp4`;

console.log(`Bundling...`);
const bundleLocation = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  webpackOverride: (config) => config,
});

console.log(`Selecting composition "${compositionId}"...`);
const composition = await selectComposition({
  serveUrl: bundleLocation,
  id: compositionId,
});

console.log(`Rendering ${composition.durationInFrames} frames...`);
await renderMedia({
  composition,
  serveUrl: bundleLocation,
  codec: "h264",
  outputLocation: outputFile,
});

console.log(`Done: ${outputFile}`);
