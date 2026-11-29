// Re-makes the home hero background images from the newest logos and mockups.
// Run with the site served on localhost:8765:  node tools/bake-hero.js
// Writes assets/home/hero-wall-light.webp, hero-wall-dark.webp and hero-wall-mask.webp (needs python3 + Pillow).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path'), os = require('os'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'assets', 'home'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-'));
(async () => {
  const b = await chromium.launch();
  for (const [n, q, o] of [['light', 'bake', {}], ['dark', 'bake', { colorScheme: 'dark' }], ['mask', 'bake=mask', {}]]) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1200 }, ...o });
    await c.addInitScript(() => { localStorage.setItem('ds-tour', 'done'); localStorage.setItem('ds-chat-seen', '1'); });
    const p = await c.newPage();
    await p.goto('http://localhost:8765/index.html?' + q);
    await p.waitForSelector('.hero-wall.is-bake', { state: 'attached' });
    await p.evaluate(() => Promise.all([...document.querySelectorAll('.hw-tile img')].map(i => i.decode().catch(() => {}))));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(TMP, n + '.png'), omitBackground: n === 'mask' });
    await c.close();
  }
  await b.close();
  execFileSync('python3', ['-c', `
import sys; from PIL import Image
t, o = sys.argv[1], sys.argv[2]
for n in ['light', 'dark']:
    Image.open(f'{t}/{n}.png').convert('RGB').resize((1280, 800), Image.LANCZOS).save(f'{o}/hero-wall-{n}.webp', quality=74, method=6)
a = Image.open(f'{t}/mask.png').convert('RGBA').resize((640, 400), Image.LANCZOS).split()[3]
w = Image.new('L', a.size, 255); Image.merge('RGBA', (w, w, w, a)).save(f'{o}/hero-wall-mask.webp', quality=60, method=6)
`, TMP, OUT], { stdio: 'inherit' });
  console.log('Baked into', OUT);
})();
