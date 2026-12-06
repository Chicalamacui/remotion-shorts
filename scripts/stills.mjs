// usage: node scripts/stills.mjs <Composition> <outPrefix> <frame,frame,...> [scale]
// Local stills with the PC's GPU (Edge + ANGLE). Bundles once into D:/remotion-tmp (C: is almost full).
import fs from "node:fs";
fs.mkdirSync("D:/remotion-tmp", { recursive: true });
process.env.TEMP = process.env.TMP = "D:/remotion-tmp";
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const path = await import("node:path");
const [id, prefix, frames, scale = "0.5"] = process.argv.slice(2);
const browserExecutable = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const chromiumOptions = { gl: "angle" };
fs.mkdirSync(path.dirname(prefix), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });
const onBrowserLog = (l) => { if (l.type === "error") console.log("[error]", l.text.slice(0, 300)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 85, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000, onBrowserLog });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
