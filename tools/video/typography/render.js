// Renders the lesson to MP4: 30 fps with real motion blur (sub-frames blended by ffmpeg), in parallel workers,
// then mixes the voice-over with the Drafty Labs sound kit (tools/video/sounds) and levels it for YouTube.
//   node render.js out.mp4 [--workers 4] [--samples 6] [--from s --to s]
const { chromium } = require("playwright"); const { spawn, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const OUT = path.resolve(args[0] || "typography.mp4"), WORKERS = +opt("--workers", 4), S = +opt("--samples", 6), FPS = 30; let SHUTTER = .5;
const PAGE = "file://" + path.join(__dirname, "index.html") + "?render", TMP = fs.mkdtempSync(path.join(os.tmpdir(), "typo-"));
async function open() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on("pageerror", e => { console.error("page error:", e.message); process.exit(1); });
  await p.goto(PAGE); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); return { b, p };
}
async function part(f0, f1, file) {
  const { b, p } = await open(); const cdp = await p.context().newCDPSession(p);
  const enc = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS * S), "-i", "-",
    "-vf", `tmix=frames=${S},select='eq(mod(n\\,${S})\\,${S - 1})',setpts=N/${FPS}/TB`, "-r", String(FPS),
    "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p", file], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = f0; f < f1; f++) for (let k = 0; k < S; k++) {
    const t = Math.max(0, f / FPS + (k - (S - 1) / 2) * (SHUTTER / FPS / S));
    await p.evaluate(t => window.seek(t), t);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    if (!enc.stdin.write(Buffer.from(data, "base64"))) await new Promise(r => enc.stdin.once("drain", r));
    if (k === 0 && (f - f0) % 300 === 0) console.log(`[${path.basename(file)}] ${f - f0}/${f1 - f0}`);
  }
  enc.stdin.end(); await new Promise(r => enc.on("close", r)); await b.close();
}
(async () => {
  const { b, p } = await open();
  const { DURATION, SFX, SH } = await p.evaluate(() => ({ DURATION: window.DURATION, SFX: window.SFX, SH: window.SHUTTER })); await b.close();
  if (SH) SHUTTER = SH;   // the page sets its shutter (1 = 360°)
  const from = +opt("--from", 0), to = +opt("--to", DURATION), F0 = Math.round(from * FPS), F1 = Math.round(to * FPS);
  const per = Math.ceil((F1 - F0) / WORKERS), parts = [];
  for (let w = 0; w < WORKERS; w++) { const a = F0 + w * per, z = Math.min(F1, a + per); if (a < z) parts.push([a, z, path.join(TMP, `p${w}.mp4`)]); }
  const t0 = Date.now();
  await Promise.all(parts.map(([a, z, f]) => part(a, z, f)));
  fs.writeFileSync(path.join(TMP, "list.txt"), parts.map(x => `file '${x[2]}'`).join("\n"));
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(TMP, "list.txt"), "-c", "copy", path.join(TMP, "video.mp4")], { stdio: "inherit" });
  // soundtrack: voice + sound kit, each effect placed so its loudest moment lands on its cue
  fs.writeFileSync(path.join(TMP, "sfx.json"), JSON.stringify(SFX));
  const mix = spawnSync("python3", [path.join(__dirname, "mix.py"), path.join(TMP, "sfx.json"), String(DURATION), String(from), String(to), path.join(TMP, "mix.wav")], { stdio: "inherit" });
  if (mix.status) process.exit(1);
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(TMP, "video.mp4"), "-i", path.join(TMP, "mix.wav"),
    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", OUT], { stdio: "inherit" });
  console.log(`Wrote ${OUT} (${((F1 - F0) / FPS).toFixed(1)} s) in ${Math.round((Date.now() - t0) / 1000)} s`);
})();
