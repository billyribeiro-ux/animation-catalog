// Scratch measurement of preview frames. Run with node, requiring pngjs from the catalog's vendored tools.
const { PNG } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/pngjs');

const fs = require('fs');
function load(p) {
  return PNG.sync.read(fs.readFileSync(p));
}
function px(img, x, y) {
  const i = (img.width * y + x) << 2;
  const d = img.data;
  return [d[i], d[i + 1], d[i + 2]];
}
function avg(img, x0, y0, x1, y1) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const [R, G, B] = px(img, x, y); r += R; g += G; b += B; n++; }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}
function sat(rgb) { const mx = Math.max(...rgb), mn = Math.min(...rgb); return mx === 0 ? 0 : (mx - mn) / mx; }

for (const f of [0, 1, 2]) {
  const img = load(`/Users/billyribeiro/clones/animation-catalog-work/fix/spot-varnish/inspect/png${f}.png`);
  console.log(`--- frame ${f} (${img.width}x${img.height})`);
  if (f === 1) {
    // meter row: find orange fill extent
    const y = 601;
    let lastOrange = -1, firstTrack = -1, lastTrack = -1;
    for (let x = 60; x < 470; x++) {
      const [r, g, b] = px(img, x, y);
      const orange = r > 120 && g > 60 && g < 160 && b < 90;
      const track = r > 40 && Math.abs(r - g) < 30 && Math.abs(g - b) < 30;
      if (orange) lastOrange = x;
      if (r > 60 && b > 55 && g > 55 && Math.abs(r - g) < 25 && Math.abs(g - b) < 25) { if (firstTrack < 0) firstTrack = x; lastTrack = x; }
    }
    console.log('meter: orange ends x=', lastOrange, 'track', firstTrack, '->', lastTrack, 'fill frac=', lastOrange > 0 && firstTrack > 0 ? ((lastOrange - firstTrack) / (lastTrack - firstTrack)).toFixed(3) : '?');
  }
  // plate interior means
  console.log('plate mean (820,150)-(1160,450):', avg(img, 820, 150, 1160, 450));
  // margin sample (left margin strip of the sheet, outside plate): x 775-800, y 200-400
  console.log('margin mean (778,200)-(800,400):', avg(img, 778, 200, 800, 400));
  // colour cast inside plate: max-min channel spread
  const pm = avg(img, 820, 150, 1160, 450);
  console.log('plate spread (max-min):', Math.max(...pm) - Math.min(...pm));
}
