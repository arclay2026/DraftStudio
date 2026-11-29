// Re-makes the home hero background images from the newest logos and mockups.
// Run with the site served on localhost:8765:  node tools/bake-hero.js
// Writes assets/home/hero-wall-light.webp and hero-wall-dark.webp (needs python3 + Pillow). Not used right now:
// the hero shows assets/home/hero-wall.webp (and hero-wall-sm.webp on phones), made in Photoshop.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path'), os = require('os'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'assets', 'home'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-'));
(async () => {
  const b = await chromium.launch();
  for (const [n, q, o] of [['light', 'bake', {}], ['dark', 'bake', { colorScheme: 'dark' }]]) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1200 }, ...o });
    await c.addInitScript(() => { localStorage.setItem('ds-tour', 'done'); localStorage.setItem('ds-chat-seen', '1'); });
    const p = await c.newPage();
    await p.goto('http://localhost:8765/index.html?' + q);
    await p.waitForSelector('.hero-wall.is-bake', { state: 'attached' });
    await p.evaluate(() => Promise.all([...document.querySelectorAll('.hw-tile img')].map(i => i.decode().catch(() => {}))));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(TMP, n + '.png'), });
    await c.close();
  }
  await b.close();
  execFileSync('python3', ['-c', `
import sys; from PIL import Image
t, o = sys.argv[1], sys.argv[2]
for n in ['light', 'dark']:
    Image.open(f'{t}/{n}.png').convert('RGB').resize((1280, 800), Image.LANCZOS).save(f'{o}/hero-wall-{n}.webp', quality=74, method=6)
`, TMP, OUT], { stdio: 'inherit' });
  console.log('Baked into', OUT);
})();
