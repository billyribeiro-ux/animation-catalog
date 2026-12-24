// Scratch probe 13: bisect the empty-w2 cause with exact parameters.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  const res = await page.evaluate(async () => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const MAP_W = 480, MAP_H = 320;
    const out = {};
    // alpha map like the pattern (white colour, varying alpha)
    const map = mk(MAP_W, MAP_H);
    const mctx = map.getContext('2d', { willReadFrequently: true });
    const md = mctx.createImageData(MAP_W, MAP_H);
    for (let i = 0; i < md.data.length; i += 4) { md.data[i] = 255; md.data[i + 1] = 255; md.data[i + 2] = 255; md.data[i + 3] = 255; }
    mctx.putImageData(md, 0, 0);

    const bandGrad = (gg, pos, widthFrac) => {
      const d = Math.hypot(MAP_W, MAP_H);
      const a = (34 * Math.PI) / 180;
      const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
      const c = (pos - 0.5) * d * 1.4;
      const cx = MAP_W / 2 + dx * c, cy = MAP_H / 2 + dy * c;
      const half = (d * widthFrac) / 2;
      const gr = gg.createLinearGradient(cx - px * half, cy - py * half, cx + px * half, cy + py * half);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      return gr;
    };

    const countOpaque = (g) => {
      const d = g.getImageData(0, 0, MAP_W, MAP_H).data;
      let op = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 30) op++;
      return op;
    };

    // i: source-in gradient on opaque map
    {
      const w = mk(MAP_W, MAP_H); const g = w.getContext('2d', { willReadFrequently: true });
      g.drawImage(map, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = bandGrad(g, 0.285, 0.51);
      g.fillRect(0, 0, MAP_W, MAP_H);
      out.i_map_sourcein_gradient = countOpaque(g);
    }
    // ii: source-over gradient on blank (gradient extent check)
    {
      const w = mk(MAP_W, MAP_H); const g = w.getContext('2d', { willReadFrequently: true });
      g.fillStyle = bandGrad(g, 0.285, 0.51);
      g.fillRect(0, 0, MAP_W, MAP_H);
      out.ii_blank_sourceover_gradient = countOpaque(g);
    }
    // iii: source-in solid white on map
    {
      const w = mk(MAP_W, MAP_H); const g = w.getContext('2d', { willReadFrequently: true });
      g.drawImage(map, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, MAP_W, MAP_H);
      out.iii_map_sourcein_white = countOpaque(g);
    }
    // iv: NO willReadFrequently on w
    {
      const w = mk(MAP_W, MAP_H); const g = w.getContext('2d');
      g.drawImage(map, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = bandGrad(g, 0.285, 0.51);
      g.fillRect(0, 0, MAP_W, MAP_H);
      out.iv_nowrf_sourcein_gradient = countOpaque(g);
    }
    // v: gradient positioned fully inside canvas (like matrix B) on map
    {
      const w = mk(MAP_W, MAP_H); const g = w.getContext('2d', { willReadFrequently: true });
      g.drawImage(map, 0, 0);
      g.globalCompositeOperation = 'source-in';
      const gr = g.createLinearGradient(0, MAP_H / 2, MAP_W, MAP_H / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, MAP_W, MAP_H);
      out.v_inside_gradient_sourcein = countOpaque(g);
    }
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
