// Two things two candidate ideas depend on, in the gate's Chromium on the served gallery:
// 1. backdrop-filter: url(#svgFilter) (a refraction filter on a glass bar over DOM content);
// 2. which OpenType feature tags change the vendored fonts' glyphs.
import { BROWSER_ARGS, launchChromium, load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';
const { chromium } = await load('playwright');
const { PNG } = await load('pngjs');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
await page.goto('http://127.0.0.1:4174/', { waitUntil: 'load' });
await page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="/shared/base.css">
<style>body{margin:0;background:#fff}.stripes{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#e33 0 14px,#fff 14px 28px,#36c 28px 42px,#fff 42px 56px)}.box{position:absolute;top:120px;width:260px;height:160px;left:60px}.b2{left:520px}</style></head>
<body><div class="stripes"></div>
<svg width="0" height="0" style="position:absolute"><filter id="disp" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="90" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
<div class="box" id="control"></div><div class="box b2" id="glass" style="backdrop-filter: url(#disp)"></div></body></html>`, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const support = await page.evaluate(() => CSS.supports('backdrop-filter: url(#disp)'));
const shot = async (id) => PNG.sync.read(await page.locator(`#${id}`).screenshot({ type: 'png' }));
const a = await shot('control');
const b = await shot('glass');
let diff = 0;
for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) diff++;
console.log(`backdrop-filter: url() supported by CSS.supports: ${support}; pixels changed by the displacement filter: ${(100 * diff / (a.width * a.height)).toFixed(1)}% of the box`);
const fonts = await page.evaluate(async () => {
  const out = [];
  const fams = [['Inter Var', ['ss01', 'ss02', 'ss03', 'cv01', 'cv02', 'cv03', 'cv04', 'cv05', 'cv06', 'cv07', 'cv08', 'cv09', 'cv10', 'cv11', 'cv12', 'cv13', 'onum', 'tnum', 'liga', 'dlig', 'calt', 'case', 'frac', 'sups', 'sinf', 'zero', 'salt']], ['Mona Sans Var', ['ss01', 'ss02', 'ss03', 'cv01', 'cv02', 'cv03', 'cv04', 'cv05', 'cv06', 'cv07', 'cv08', 'onum', 'tnum', 'liga', 'dlig', 'calt', 'case', 'frac', 'zero', 'salt']], ['Lora Var', ['ss01', 'ss02', 'ss03', 'cv01', 'cv02', 'swsh', 'onum', 'tnum', 'liga', 'dlig', 'calt', 'case', 'frac', 'ordn', 'zero', 'salt', 'smcp', 'pcap', 'unic', 'locl']]];
  const text = 'aefgjklqQ712345&?';
  for (const [fam, tags] of fams) {
    for (const weight of [400, 700]) {
      await document.fonts.load(`${weight} 90px "${fam}"`);
      const draw = (feat) => { const c = document.createElement('canvas'); c.width = 1100; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1100, 150); x.fillStyle = '#000'; x.font = `${weight} 90px "${fam}"`; x.fontFeatureSettings = feat; x.fillText(text, 10, 110); return x.getImageData(0, 0, 1100, 150).data; };
      const base = draw('normal');
      for (const tag of tags) { const d = draw(`"${tag}" 1`); let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - base[i]) > 40) n++; if (n > 60) out.push(`${fam.replace(' Var', '')} ${weight} ${tag}:${n}`); }
    }
  }
  return out;
});
console.log('features that change glyphs:', fonts.join(' | ') || 'none');
await browser.close();
