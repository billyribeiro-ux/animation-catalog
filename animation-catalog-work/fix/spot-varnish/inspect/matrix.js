// Scratch probe 12: composite x fill matrix to isolate the empty result.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  const res = await page.evaluate(async () => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const W = 200, H = 100;
    const grad = (ctx) => {
      const gr = ctx.createLinearGradient(0, H / 2, W, H / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      return gr;
    };
    const solid = (ctx) => { const gr = ctx.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)'); return gr; };
    const out = {};
    const probe = (name, fn) => {
      const c = mk(W, H);
      const g = c.getContext('2d', { willReadFrequently: true });
      // base: opaque red left half, transparent right half
      g.fillStyle = '#ff0000';
      g.fillRect(0, 0, W / 2, H);
      fn(g);
      const d = g.getImageData(0, 0, W, H).data;
      let op = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 30) op++;
      out[name] = { opaquePixels: op };
    };
    probe('A_gradient_sourceover_on_blank', (g) => { g.fillStyle = grad(g); g.fillRect(0, 0, W, H); });
    probe('B_gradient_sourcein_on_red', (g) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = grad(g); g.fillRect(0, 0, W, H); });
    probe('C_solidgradient_sourcein_on_red', (g) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = solid(g); g.fillRect(0, 0, W, H); });
    probe('D_solidwhite_sourcein_on_red', (g) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); });
    probe('E_gradient_destinationin_on_red', (g) => { g.globalCompositeOperation = 'destination-in'; g.fillStyle = grad(g); g.fillRect(0, 0, W, H); });
    probe('F_gradient_sourceatop_on_red', (g) => { g.globalCompositeOperation = 'source-atop'; g.fillStyle = grad(g); g.fillRect(0, 0, W, H); });
    // G: gradient created on ANOTHER context then used here
    probe('H_gradient_readback', (g) => { g.fillStyle = grad(g); const gr = g.fillStyle; g.fillStyle = gr; g.fillRect(0, 0, W, H); });
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
