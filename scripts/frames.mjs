// Imprime o número de frames de uma composição: node scripts/frames.mjs SantoShort
import { bundle } from "@remotion/bundler";
import { selectComposition } from "@remotion/renderer";
import path from "node:path";

const id = process.argv[2];
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const comp = await selectComposition({ serveUrl, id, chromiumOptions: { gl: "swangle" } });
process.stdout.write(String(comp.durationInFrames));
