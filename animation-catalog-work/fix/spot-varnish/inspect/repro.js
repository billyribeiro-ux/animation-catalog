// Scratch probe 11: isolated replica of build() + drawBand() inside the live page.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  const res = await page.evaluate(async () => {
    const MAP_W = 480, MAP_H = 320, RAKE_W = 0.34;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = '/assets/abstract-07.jpg'; });
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // build inkMap exactly like the pattern
    const map = mk(MAP_W, MAP_H);
    const mctx = map.getContext('2d', { willReadFrequently: true });
    const s = Math.max(MAP_W / img.naturalWidth, MAP_H / img.naturalHeight);
    mctx.drawImage(img, (MAP_W - img.naturalWidth * s) / 2, (MAP_H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    const md = mctx.getImageData(0, 0, MAP_W, MAP_H);
    const pr = [236, 229, 212];
    for (let i = 0; i < md.data.length; i += 4) {
      const d = Math.max(Math.abs(md.data[i] - pr[0]), Math.abs(md.data[i + 1] - pr[1]), Math.abs(md.data[i + 2] - pr[2]));
      md.data[i + 3] = smooth(14, 70, d) * 255;
    }
    mctx.putImageData(md, 0, 0);
    // replica drawBand onto a test canvas
    const test = mk(480, 400);
    const g = test.getContext('2d');
    g.fillStyle = '#ece5d4';
    g.fillRect(0, 0, 480, 400);
    const bandGrad = (gg, w, h, pos, widthFrac, profile) => {
      const d = Math.hypot(w, h);
      const a = (34 * Math.PI) / 180;
      const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
      const c = (pos - 0.5) * d * 1.4;
      const cx = w / 2 + dx * c, cy = h / 2 + dy * c;
      const half = (d * widthFrac) / 2;
      const gr = gg.createLinearGradient(cx - px * half, cy - py * half, cx + px * half, cy + py * half);
      profile.forEach(([o, al]) => gr.addColorStop(o, `rgba(255,255,255,${al})`));
      return gr;
    };
    const BAND_PROFILE = [[0, 0], [0.3, 0.5], [0.5, 1], [0.7, 0.5], [1, 0]];
    const TINT_PROFILE = [[0, 0], [0.5, 0.85], [1, 0]];
    const out = {};
    for (const pos of [0.285, 0.616, 0.781]) {
      const w2 = mk(MAP_W, MAP_H);
      const w2ctx = w2.getContext('2d');
      w2ctx.clearRect(0, 0, MAP_W, MAP_H);
      w2ctx.drawImage(map, 0, 0);
      w2ctx.globalCompositeOperation = 'source-in';
      w2ctx.fillStyle = bandGrad(w2ctx, MAP_W, MAP_H, pos, RAKE_W * 1.5, TINT_PROFILE);
      w2ctx.fillRect(0, 0, MAP_W, MAP_H);
      w2ctx.globalCompositeOperation = 'source-over';
      g.globalAlpha = 0.92;
      g.drawImage(w2, 40, 40, 400, 266);
      const d = g.getImageData(40, 40, 400, 266).data;
      let satCount = 0, maxSpread = 0;
      for (let i = 0; i < d.length; i += 4) {
        const sp = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        if (sp > 40) satCount++;
        if (sp > maxSpread) maxSpread = sp;
      }
      out['pos_' + pos] = { saturatedPixels: satCount, maxSpread };
      g.clearRect(0, 0, 480, 400);
      g.fillStyle = '#ece5d4';
      g.fillRect(0, 0, 480, 400);
    }
    out.mapAlphaSample = mctx.getImageData(240, 160, 1, 1).data.join(',');
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
