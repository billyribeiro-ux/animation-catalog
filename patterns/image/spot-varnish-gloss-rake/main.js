/**
 * Spot UV varnish under a raking light.
 *
 * The proof sheet is matte paper; its artwork exists only as a clear coat — a varnish map
 * derived from where the artwork's ink would sit, printed nowhere in colour. Scroll runs
 * the coat pass: a varnish roller crosses the plate at 34 degrees, laying down wet gloss in
 * the shapes of the artwork behind it (white wet sheen, specular highlight along its track)
 * while the uncoated sheet ahead stays dead matte. Flat-on, the sheet reads as blank coated
 * paper. Past the sweep the raking light holds the mirror angle and the picture stands up
 * glassy — bright specular bands, soft reflected highlights and darker reflections, all in
 * light-borrowed tints — while the matte margins stay dead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // must match .track in the CSS
const SWEEP0 = 0.14; // progress where the rake enters the sheet
const SWEEP1 = 0.72; // progress where the rake leaves and the glassy hold begins
const RAKE_DEG = 34; // rake angle of the light band
const RAKE_W = 0.34; // light band width, fraction of the plate diagonal
const WET = 0.34; // wet sheen strength of the freshly laid coat behind the roller
const SHADE = 0.7; // neutral reflection shading of the glassy hold
const GLOSS = 0.9; // specular strength of the glassy hold
const GHOST = 0.05; // idle sheen of the uncoated plate, flat-on
const SMOOTH = 0.5; // per-frame fraction the display progress lerps toward the scroll
const MAP_W = 480;
const MAP_H = 320;
const SEED = 40407;
// -----------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const canvas = document.querySelector('[data-sheet]');
const sctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const rakeEl = document.querySelector('[data-rake]');
const fillEl = document.querySelector('[data-fill]');

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 14), 1 | a)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function drawCover(g, img, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

const BAND_PROFILE = [
  [0, 0],
  [0.3, 0.5],
  [0.5, 1],
  [0.7, 0.5],
  [1, 0],
];
const CORE_PROFILE = [
  [0, 0],
  [0.5, 1],
  [1, 0],
];

const PLATE_F = { x: 0.09, y: 0.125, w: 0.82, h: 0.545 };
let DPR = 1;
let SW = 0;
let SH = 0;
let P = { x: 0, y: 0, w: 0, h: 0 };
let paper;
let inkMap;
let shadeMap;
let glossMap;
let softWhite;
let sheenHold;
let coreHold;
const w1 = mkCanvas(MAP_W, MAP_H);
const w2 = mkCanvas(MAP_W, MAP_H);
const w3 = mkCanvas(MAP_W, MAP_H);
const w4 = mkCanvas(MAP_W, MAP_H);
const w1ctx = w1.getContext('2d');
const w2ctx = w2.getContext('2d');
const w3ctx = w3.getContext('2d');
const w4ctx = w4.getContext('2d');

let target = 0;
let shown = 0;
let lastState = '';
let lastRake = '';

// Raking-light band across the canvas at RAKE_DEG, its centre travelling perpendicular to
// the band as `pos` runs 0..1 (a true sweep across the sheet).
function bandGrad(g, w, h, pos, widthFrac, profile) {
  const d = Math.hypot(w, h);
  const a = (RAKE_DEG * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const px = -dy;
  const py = dx;
  const c = (pos - 0.5) * d * 1.4;
  const cx = w / 2 + px * c;
  const cy = h / 2 + py * c;
  const half = (d * widthFrac) / 2;
  const gr = g.createLinearGradient(cx - px * half, cy - py * half, cx + px * half, cy + py * half);
  profile.forEach(([o, al]) => gr.addColorStop(o, `rgba(255,255,255,${al})`));
  return gr;
}

// Step mask along the same travel axis: fully coated behind the coat front at `pos`,
// bare sheet ahead of it.
function coatStep(g, w, h, pos) {
  const d = Math.hypot(w, h);
  const a = (RAKE_DEG * Math.PI) / 180;
  const px = -Math.sin(a);
  const py = Math.cos(a);
  const span = d * 0.78;
  const x0 = w / 2 - px * span;
  const y0 = h / 2 - py * span;
  const x1 = w / 2 + px * span;
  const y1 = h / 2 + py * span;
  const t = 0.5 + ((pos - 0.5) * d * 1.4) / (2 * span);
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(Math.max(0, t - 0.014), 'rgba(255,255,255,1)');
  gr.addColorStop(Math.min(1, t + 0.028), 'rgba(255,255,255,0)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  return gr;
}

function buildPaper() {
  const c = mkCanvas(Math.round(SW * DPR), Math.round(SH * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#ece5d4';
  g.fillRect(0, 0, SW, SH);
  const rand = mulberry32(SEED);
  g.globalAlpha = 0.05;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(paper_noise, 0, 0, SW, SH);
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = 0.045;
  g.drawImage(paper_noise, -SW * 0.3, -SH * 0.2, SW * 1.6, SH * 1.4);
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 320; i++) {
    g.fillStyle = i % 3 ? 'rgba(94,82,60,1)' : 'rgba(255,255,248,1)';
    g.globalAlpha = 0.03 + rand() * 0.07;
    g.fillRect(rand() * SW, rand() * SH, 1 + rand() * 1.6, 1 + rand() * 1.2);
  }
  g.globalAlpha = 1;
  // the coated plate reads a touch smoother and brighter than the raw sheet
  g.fillStyle = 'rgba(255,252,242,0.16)';
  g.fillRect(P.x, P.y, P.w, P.h);
  const vg = g.createRadialGradient(SW / 2, SH / 2, Math.min(SW, SH) * 0.35, SW / 2, SH / 2, Math.max(SW, SH) * 0.75);
  vg.addColorStop(0, 'rgba(60,48,30,0)');
  vg.addColorStop(1, 'rgba(60,48,30,0.16)');
  g.fillStyle = vg;
  g.fillRect(0, 0, SW, SH);
  return c;
}

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  SW = sheet.offsetWidth;
  SH = sheet.offsetHeight;
  canvas.width = Math.round(SW * DPR);
  canvas.height = Math.round(SH * DPR);
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  P = { x: PLATE_F.x * SW, y: PLATE_F.y * SH, w: PLATE_F.w * SW, h: PLATE_F.h * SH };
  paper = buildPaper();
}

function drawMarks() {
  sctx.save();
  sctx.strokeStyle = 'rgba(58,51,39,0.9)';
  sctx.lineWidth = 1.2;
  const o = 7;
  const len = 15;
  [
    [P.x, P.y, -1, -1],
    [P.x + P.w, P.y, 1, -1],
    [P.x, P.y + P.h, -1, 1],
    [P.x + P.w, P.y + P.h, 1, 1],
  ].forEach(([x, y, sx, sy]) => {
    sctx.beginPath();
    sctx.moveTo(x + sx * o, y);
    sctx.lineTo(x + sx * (o + len), y);
    sctx.moveTo(x, y + sy * o);
    sctx.lineTo(x, y + sy * (o + len));
    sctx.stroke();
  });
  sctx.strokeStyle = 'rgba(58,51,39,0.3)';
  sctx.lineWidth = 1;
  sctx.strokeRect(P.x, P.y, P.w, P.h);
  sctx.restore();
}

// The varnish roller: a dark cylinder crossing the plate along the band, its contact line
// riding the coat front, casting its shadow on the bare sheet ahead.
function drawRoller(p) {
  const q = (p - SWEEP0) / (SWEEP1 - SWEEP0);
  const pos = 0.02 + q * 0.96;
  const d = Math.hypot(MAP_W, MAP_H);
  const a = (RAKE_DEG * Math.PI) / 180;
  const px = -Math.sin(a);
  const py = Math.cos(a);
  const c = (pos - 0.5) * d * 1.4;
  const cx = MAP_W / 2 + px * c;
  const cy = MAP_H / 2 + py * c;
  w4ctx.clearRect(0, 0, MAP_W, MAP_H);
  w4ctx.save();
  w4ctx.translate(cx, cy);
  w4ctx.rotate(a);
  const L = d * 1.1;
  const R = d * 0.024;
  // cast shadow on the sheet, ahead of the contact line
  w4ctx.filter = 'blur(3px)';
  w4ctx.fillStyle = 'rgba(28,24,16,0.20)';
  w4ctx.beginPath();
  w4ctx.ellipse(0, R * 1.9, (L / 2) * 0.97, R * 1.15, 0, 0, Math.PI * 2);
  w4ctx.fill();
  w4ctx.filter = 'none';
  // roller body: cylinder shading, light catching the upper edge
  const body = w4ctx.createLinearGradient(0, -R, 0, R);
  body.addColorStop(0, '#6b675e');
  body.addColorStop(0.42, '#45413a');
  body.addColorStop(1, '#1f1d18');
  w4ctx.fillStyle = body;
  w4ctx.beginPath();
  w4ctx.arc(-L / 2 + R, 0, R, Math.PI / 2, (3 * Math.PI) / 2);
  w4ctx.arc(L / 2 - R, 0, R, -Math.PI / 2, Math.PI / 2);
  w4ctx.closePath();
  w4ctx.fill();
  // specular streak along the lit edge
  w4ctx.filter = 'blur(1.5px)';
  w4ctx.fillStyle = 'rgba(255,252,244,0.85)';
  w4ctx.fillRect(-L / 2 + R * 1.4, -R * 0.72, L - R * 2.8, R * 0.34);
  // bright meniscus of the coat it has just laid, and the dark wet contact line
  w4ctx.fillStyle = 'rgba(255,252,244,0.5)';
  w4ctx.fillRect(-L / 2 + R * 1.2, -R * 0.12, L - R * 2.4, R * 0.18);
  w4ctx.fillStyle = 'rgba(20,17,12,0.45)';
  w4ctx.fillRect(-L / 2 + R, R * 0.55, L - R * 2, R * 0.28);
  w4ctx.filter = 'none';
  w4ctx.restore();
  sctx.drawImage(w4, P.x, P.y, P.w, P.h);
}

function drawBand(p) {
  const q = (p - SWEEP0) / (SWEEP1 - SWEEP0);
  const pos = 0.02 + q * 0.96;
  // wet coat laid down behind the roller: soft sheen in the shapes of the artwork
  w2ctx.globalCompositeOperation = 'source-over';
  w2ctx.clearRect(0, 0, MAP_W, MAP_H);
  w2ctx.drawImage(softWhite, 0, 0);
  w2ctx.globalCompositeOperation = 'source-in';
  w2ctx.fillStyle = coatStep(w2ctx, MAP_W, MAP_H, pos);
  w2ctx.fillRect(0, 0, MAP_W, MAP_H);
  w2ctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = WET;
  sctx.drawImage(w2, P.x, P.y, P.w, P.h);
  // glassy sheen along the wet track, only where the coat has been laid
  w1ctx.globalCompositeOperation = 'source-over';
  w1ctx.clearRect(0, 0, MAP_W, MAP_H);
  w1ctx.drawImage(glossMap, 0, 0);
  w1ctx.globalCompositeOperation = 'source-in';
  w1ctx.fillStyle = bandGrad(w1ctx, MAP_W, MAP_H, pos, RAKE_W, BAND_PROFILE);
  w1ctx.fillRect(0, 0, MAP_W, MAP_H);
  w1ctx.fillStyle = coatStep(w1ctx, MAP_W, MAP_H, pos);
  w1ctx.fillRect(0, 0, MAP_W, MAP_H);
  w1ctx.globalCompositeOperation = 'source-over';
  sctx.globalCompositeOperation = 'screen';
  sctx.globalAlpha = 0.6;
  sctx.drawImage(w1, P.x, P.y, P.w, P.h);
  // hot glint right at the wet front
  w3ctx.globalCompositeOperation = 'source-over';
  w3ctx.clearRect(0, 0, MAP_W, MAP_H);
  w3ctx.drawImage(softWhite, 0, 0);
  w3ctx.globalCompositeOperation = 'source-in';
  w3ctx.fillStyle = bandGrad(w3ctx, MAP_W, MAP_H, pos, RAKE_W * 0.32, CORE_PROFILE);
  w3ctx.fillRect(0, 0, MAP_W, MAP_H);
  w3ctx.fillStyle = coatStep(w3ctx, MAP_W, MAP_H, pos);
  w3ctx.fillRect(0, 0, MAP_W, MAP_H);
  w3ctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 0.85;
  sctx.drawImage(w3, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'source-over';
  // the same raking light crosses the bare sheet, faintly
  sctx.globalAlpha = 0.06;
  sctx.fillStyle = bandGrad(sctx, SW, SH, pos, 0.5, BAND_PROFILE);
  sctx.fillRect(0, 0, SW, SH);
  sctx.globalAlpha = 1;
  drawRoller(p);
}

function drawHold(p) {
  const hr = Math.min(1, (p - SWEEP1) / 0.1);
  // the picture as reflection only: darker and lighter reflections modelling the shapes
  sctx.globalAlpha = SHADE * hr;
  sctx.drawImage(shadeMap, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'screen';
  sctx.globalAlpha = GLOSS * 0.22 * hr;
  sctx.drawImage(glossMap, P.x, P.y, P.w, P.h);
  sctx.globalAlpha = GLOSS * 0.5 * hr;
  sctx.drawImage(sheenHold, P.x, P.y, P.w, P.h);
  sctx.globalAlpha = GLOSS * 0.42 * hr;
  sctx.drawImage(coreHold, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
}

function setReadout(state, rake) {
  if (state !== lastState) {
    lastState = state;
    stateEl.textContent = state;
  }
  if (rake !== lastRake) {
    lastRake = rake;
    rakeEl.textContent = rake;
  }
}

function render(p) {
  sctx.clearRect(0, 0, SW, SH);
  sctx.drawImage(paper, 0, 0, SW, SH);
  drawMarks();
  if (p < SWEEP0) {
    // flat-on: blank matte coated paper — at most a sheen so faint it reads as tooth
    sctx.globalAlpha = GHOST;
    sctx.drawImage(softWhite, P.x, P.y, P.w, P.h);
    sctx.globalAlpha = 1;
    setReadout('flat matte', '— off sheet');
  } else if (p < SWEEP1) {
    drawBand(p);
    setReadout('coat in motion', `${Math.round(RAKE_DEG)}° sweep`);
  } else {
    drawHold(p);
    setReadout('glass held', `${Math.round(RAKE_DEG)}° inspect`);
  }
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
}

function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  target = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
}

function frame() {
  shown += (target - shown) * SMOOTH;
  if (Math.abs(target - shown) < 0.0008) shown = target;
  render(shown);
  requestAnimationFrame(frame);
}

let paper_noise;

async function build() {
  const [artImg, noiseImg] = await Promise.all([
    loadImage('/assets/abstract-07.jpg'),
    loadImage('/assets/noise.png'),
  ]);
  paper_noise = noiseImg;

  // Varnish map: the coat sits wherever the artwork's ink would sit — anything that is not
  // paper. Alpha carries the coat thickness. The same pass builds the neutral reflection
  // shading for the glassy hold: greys with tints borrowed from the light, never ink colour.
  const map = mkCanvas(MAP_W, MAP_H);
  const mctx = map.getContext('2d', { willReadFrequently: true });
  drawCover(mctx, artImg, MAP_W, MAP_H);
  const md = mctx.getImageData(0, 0, MAP_W, MAP_H);
  const pr = [236, 229, 212];
  shadeMap = mkCanvas(MAP_W, MAP_H);
  const shd = shadeMap.getContext('2d');
  const sd = shd.createImageData(MAP_W, MAP_H);
  for (let i = 0; i < md.data.length; i += 4) {
    const d = Math.max(
      Math.abs(md.data[i] - pr[0]),
      Math.abs(md.data[i + 1] - pr[1]),
      Math.abs(md.data[i + 2] - pr[2])
    );
    const a = smoothstep(14, 70, d) * 255;
    md.data[i + 3] = a;
    const l = (0.299 * md.data[i] + 0.587 * md.data[i + 1] + 0.114 * md.data[i + 2]) / 255;
    const c = 38 + l * 217;
    sd.data[i] = Math.max(0, Math.min(255, c + (l - 0.5) * 16));
    sd.data[i + 1] = Math.max(0, Math.min(255, c + (l - 0.5) * 4));
    sd.data[i + 2] = Math.max(0, Math.min(255, c - (l - 0.5) * 18));
    sd.data[i + 3] = a;
  }
  mctx.putImageData(md, 0, 0);
  inkMap = map;
  shd.putImageData(sd, 0, 0);

  // White specular version of the same map.
  glossMap = mkCanvas(MAP_W, MAP_H);
  const gctx = glossMap.getContext('2d');
  gctx.drawImage(map, 0, 0);
  gctx.globalCompositeOperation = 'source-in';
  gctx.fillStyle = '#ffffff';
  gctx.fillRect(0, 0, MAP_W, MAP_H);
  gctx.globalCompositeOperation = 'source-over';

  // Soft white coat, for the idle sheen, the wet pass and the hot glint.
  softWhite = mkCanvas(MAP_W, MAP_H);
  const sctxW = softWhite.getContext('2d');
  sctxW.filter = 'blur(4px)';
  sctxW.drawImage(map, 0, 0);
  sctxW.filter = 'none';
  sctxW.globalCompositeOperation = 'source-in';
  sctxW.fillStyle = '#ffffff';
  sctxW.fillRect(0, 0, MAP_W, MAP_H);
  sctxW.globalCompositeOperation = 'source-over';

  // Directional sheen held across the plate for the final glassy state.
  sheenHold = mkCanvas(MAP_W, MAP_H);
  const sctx3 = sheenHold.getContext('2d');
  sctx3.drawImage(glossMap, 0, 0);
  sctx3.globalCompositeOperation = 'source-in';
  sctx3.fillStyle = bandGrad(sctx3, MAP_W, MAP_H, 0.5, 1.25, BAND_PROFILE);
  sctx3.fillRect(0, 0, MAP_W, MAP_H);
  sctx3.globalCompositeOperation = 'source-over';

  // Narrower hot band the light holds at the mirror angle.
  coreHold = mkCanvas(MAP_W, MAP_H);
  const sctxC = coreHold.getContext('2d');
  sctxC.drawImage(glossMap, 0, 0);
  sctxC.globalCompositeOperation = 'source-in';
  sctxC.fillStyle = bandGrad(sctxC, MAP_W, MAP_H, 0.5, 0.5, CORE_PROFILE);
  sctxC.fillRect(0, 0, MAP_W, MAP_H);
  sctxC.globalCompositeOperation = 'source-over';

  layout();
  readScroll();
  render(0);
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', () => {
  layout();
});
build();
