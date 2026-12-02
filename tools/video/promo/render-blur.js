// Renders index.html at 30 fps with real motion blur: 4 sub-frames per frame across a 180° shutter, averaged by ffmpeg.
const { chromium } = require('playwright'); const { spawn, spawnSync } = require('child_process'); const fs = require('fs');
const OUT = process.argv[2], S = 10, FPS = 30, SHUTTER = .5;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => { console.error('page error', e.message); process.exit(1); });
  await p.goto('file://' + __dirname + '/index.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const { DURATION, SFX } = await p.evaluate(() => ({ DURATION: window.DURATION, SFX: window.SFX }));
  const N = Math.round(DURATION * FPS);
  const enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS * S), '-i', '-',
    '-vf', `tmix=frames=${S},select='eq(mod(n\\,${S})\\,${S - 1})',setpts=N/${FPS}/TB`, '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', 'video.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const cdp = await p.context().newCDPSession(p);
  for (let f = 0; f < N; f++) for (let k = 0; k < S; k++) {
    const t = Math.max(0, f / FPS + (k - (S - 1) / 2) * (SHUTTER / FPS / S));
    await p.evaluate(t => window.seek(t), t);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    if (!enc.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => enc.stdin.once('drain', r));
  }
  enc.stdin.end(); await new Promise(r => enc.on('close', r)); await b.close();
  fs.writeFileSync('sfx.json', JSON.stringify(SFX));
  const mix = spawnSync('python3', [require('path').join(__dirname, '..', 'shared', 'mix.py'), 'sfx.json', String(DURATION), 'mix.wav'], { stdio: 'inherit' });
  if (mix.status) process.exit(1);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'video.mp4', '-i', 'mix.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', OUT], { stdio: 'inherit' });
  console.log('wrote', OUT, N, 'frames');
})();
