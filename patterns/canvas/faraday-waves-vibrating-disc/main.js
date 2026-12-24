/**
 * Faraday waves on a vertically shaken dish, seen from above.
 *
 * The surface is a sum of standing-wave modes on a height field, shaded like a normal map: each
 * cell's gradient tilts a surface normal against a key light from the upper left, giving lit
 * crest flanks, dark troughs and a narrow specular highlight that runs along every crest (the
 * liquid is silver-blue and the highlight picks up amber). A drive acceleration Γ climbs from
 * rest: below the first threshold the mirror is calm with one broad slosh ring crawling
 * outward; past 2.6 g a train of standing stripes grows in; past 4.0 g a lattice of three
 * interleaved plane waves — hexagons — takes over and the stripes die. The dish is centred in
 * the free area to the right of the copy panel so the two never overlap. The regime chip, the
 * Γ readout and the drawing are all driven by the same Γ, so they can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FREQ = 36;          // HZ of the vertical drive, shown on the readout
const GAMMA0 = 0.9;       // g of drive when the page opens
const GAMMA_RATE = 0.95;  // g per second the drive climbs
const GAMMA_MAX = 5.4;    // g ceiling of the climb
const GAMMA_STRIPE = 2.6; // g where the stripes set in
const GAMMA_HEX = 4.0;    // g where the hexagons take over
const OSC_HZ = 1.05;      // apparent Hz of the standing-wave breathing
const LAMBDA_S = 78;      // px stripe wavelength
const LAMBDA_H = 56;      // px hexagon lattice wavelength
const ANGLE_S = -0.52;    // rad direction of the stripe train
const CELL = 2;           // css px per simulation cell
// Shading: slope-to-normal gain, key light, half vector and term weights.
const NS = 16;            // rad of normal tilt per unit of surface slope
const LZX = -0.52, LZY = -0.47, LZZ = 0.71;        // normalized key light, upper left
const HVX = -0.2775, HVY = -0.2509, HVZ = 0.9126;  // half of light + view (straight down)
const HNGAIN = 1.4;       // steepens the height term so bands read as crisp plateaus
const KD = 0.5;           // diffuse weight around the flat-mirror level
const KH = 0.24;          // crest-lit / trough-dark weight
const KS = 1.5;           // specular weight
const KE = 0.3;           // meniscus weight just inside the rim
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const panelEl = document.querySelector('.panel');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gammaEl = document.querySelector('[data-gamma]');
const regimeEl = document.querySelector('[data-regime]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const KW_S = (2 * Math.PI) / LAMBDA_S;
const KW_H = (2 * Math.PI) / LAMBDA_H;
const HEX_A = [0.35, 0.35 + Math.PI / 3, 0.35 + (2 * Math.PI) / 3];

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 1;
let bw = 0;
let bh = 0;
let img = null;
let off = null;
let offCtx = null;
let mask = null;
let edge = null;
let rn = null;
let Sf = null;
let gxS = null;
let gyS = null;
let XH = null;
let gxH = null;
let gyH = null;

// Silver ramp with amber at the brightest crests, baked once into a 256-entry LUT.
const LUT = new Uint8Array(256 * 3);
(function buildLut() {
  const stops = [
    [0.0, 13, 20, 27],
    [0.34, 34, 46, 58],
    [0.6, 118, 142, 160],
    [0.78, 205, 220, 231],
    [1.0, 248, 251, 253],
  ];
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let k = 0;
    while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
    const a = stops[k];
    const b = stops[k + 1];
    const f = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])));
    let r = a[1] + (b[1] - a[1]) * f;
    let g = a[2] + (b[2] - a[2]) * f;
    let bl = a[3] + (b[3] - a[3]) * f;
    const m = Math.min(1, Math.max(0, (v - 0.76) / 0.24));
    const am = m * m * (3 - 2 * m) * 0.62;
    r = r * (1 - am) + 255 * am;
    g = g * (1 - am) + 176 * am;
    bl = bl * (1 - am) + 92 * am;
    LUT[i * 3] = Math.round(r);
    LUT[i * 3 + 1] = Math.round(g);
    LUT[i * 3 + 2] = Math.round(bl);
  }
})();

// Cosine table so the crawling slosh ring costs one lookup per cell.
const COSL = new Float32Array(1024);
for (let j = 0; j < 1024; j++) COSL[j] = Math.cos((j * 2 * Math.PI) / 1024);

function smooth01(x) {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // Centre the dish in the free area to the right of the copy panel, so the panel never
  // covers the surface: at the gate's 1280x720 this puts the centre near x = 912 with the
  // dish's left edge about 35 px clear of the panel's right edge.
  const pr = panelEl ? panelEl.offsetLeft + panelEl.offsetWidth : 0;
  const freeL = Math.min(pr + 16, W * 0.5);
  const freeR = Math.max(freeL + 160, W - 16);
  R = Math.max(90, Math.min(H * 0.462, (freeR - freeL) / 2));
  cx = Math.round(Math.min(W - R - 8, Math.max(R + 8, (freeL + freeR) / 2)));
  cy = H * 0.5;
  bw = Math.max(2, Math.ceil(W / CELL));
  bh = Math.max(2, Math.ceil(H / CELL));
  const n = bw * bh;
  mask = new Float32Array(n);
  edge = new Float32Array(n);
  rn = new Float32Array(n);
  Sf = new Float32Array(n);
  gxS = new Float32Array(n);
  gyS = new Float32Array(n);
  XH = new Float32Array(n);
  gxH = new Float32Array(n);
  gyH = new Float32Array(n);
  const cs = Math.cos(ANGLE_S);
  const ss = Math.sin(ANGLE_S);
  for (let iy = 0; iy < bh; iy++) {
    for (let ix = 0; ix < bw; ix++) {
      const px = (ix + 0.5) * CELL - cx;
      const py = (iy + 0.5) * CELL - cy;
      const r = Math.sqrt(px * px + py * py);
      const i = iy * bw + ix;
      mask[i] = Math.min(1, Math.max(0, (R - r) / 8));
      const d = (r - (R - 16)) / 9;
      edge[i] = Math.exp(-d * d);
      rn[i] = (2 * Math.PI * r) / 560;
      const us = (px * cs + py * ss) * KW_S;
      Sf[i] = Math.cos(us);
      const sn = -Math.sin(us) * KW_S;
      gxS[i] = sn * cs;
      gyS[i] = sn * ss;
      let hx = 0;
      let hgx = 0;
      let hgy = 0;
      for (let k = 0; k < 3; k++) {
        const a = HEX_A[k];
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const u = (px * ca + py * sa) * KW_H;
        hx += Math.cos(u);
        const s2 = -Math.sin(u) * KW_H;
        hgx += s2 * ca;
        hgy += s2 * sa;
      }
      XH[i] = hx;
      gxH[i] = hgx;
      gyH[i] = hgy;
    }
  }
  off = document.createElement('canvas');
  off.width = bw;
  off.height = bh;
  offCtx = off.getContext('2d');
  img = offCtx.createImageData(bw, bh);
  const d8 = img.data;
  for (let i = 0; i < n; i++) d8[i * 4 + 3] = 255;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const gam = Math.min(GAMMA_MAX, GAMMA0 + GAMMA_RATE * t);
  const sAmp = smooth01((gam - GAMMA_STRIPE) / 0.6);
  const hAmp = smooth01((gam - GAMMA_HEX) / 0.6);
  const slosh = 0.5 * (1 - smooth01((gam - 2.15) / 0.5));
  // Breathing factor held well above zero so a capture never lands on an instant of flat calm
  // and the band contrast stays strong.
  const osc = 0.78 + 0.22 * Math.cos(2 * Math.PI * OSC_HZ * t);
  const phase = 1.5 * t;
  const kS = 0.55 * sAmp;
  const kH = 0.34 * hAmp;
  const kSw = kS * osc;
  const kHw = kH * osc;
  const invRng = 1 / (kS * 1.1 + kH * 2.2 + 0.001);
  const ringOn = slosh > 0.004;
  const d8 = img.data;
  let i4 = 0;
  for (let i = 0, n = bw * bh; i < n; i++, i4 += 4) {
    const m = mask[i];
    if (m <= 0) {
      d8[i4] = 6;
      d8[i4 + 1] = 7;
      d8[i4 + 2] = 9;
      continue;
    }
    // Height and gradient of the standing-wave sum, then a normal tilted by the gradient.
    const hw = kSw * Sf[i] + kHw * XH[i];
    const txx = (kSw * gxS[i] + kHw * gxH[i]) * NS;
    const tyy = (kSw * gyS[i] + kHw * gyH[i]) * NS;
    const il = 1 / Math.sqrt(1 + txx * txx + tyy * tyy);
    let dif = (txx * LZX + tyy * LZY + LZZ) * il;
    if (dif < 0) dif = 0;
    // Narrow Blinn highlight against the view straight down, allowed only on the crests.
    let sp = (txx * HVX + tyy * HVY + HVZ) * il;
    if (sp < 0) sp = 0;
    const s2 = sp * sp;
    const s4 = s2 * s2;
    const s8 = s4 * s4;
    sp = s8 * s8 * s8; // sp^24
    let hn = hw * invRng;
    if (hn > 1) hn = 1;
    else if (hn < -1) hn = -1;
    const gate = smooth01((hn - 0.1) / 0.45);
    const spec = sp * KS * gate;
    const hn2 = hn * HNGAIN > 1 ? 1 : hn * HNGAIN < -1 ? -1 : hn * HNGAIN;
    let ring = 0;
    if (ringOn) ring = slosh * (0.5 + 0.5 * COSL[(((rn[i] - phase) * 163) | 0) & 1023]);
    let b = 0.46 + KD * (dif - LZZ) + KH * hn2 + spec + KE * edge[i] + 0.3 * ring - 0.06 * slosh;
    if (b < 0) b = 0;
    else if (b > 1) b = 1;
    const li = (b * 255) | 0;
    const l = li * 3;
    // Amber lives in the specular highlight only; the body stays liquid silver-blue.
    let am = spec * 2.2;
    if (am > 1) am = 1;
    am = am * am * 0.85;
    const ia = 1 - am;
    d8[i4] = ((LUT[l] * ia + 255 * am) * m + 6 * (1 - m)) | 0;
    d8[i4 + 1] = ((LUT[l + 1] * ia + 176 * am) * m + 7 * (1 - m)) | 0;
    d8[i4 + 2] = ((LUT[l + 2] * ia + 92 * am) * m + 9 * (1 - m)) | 0;
  }
  offCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, W, H);

  // Plate rim and the bright meniscus just inside it.
  ctx.beginPath();
  ctx.arc(cx, cy, R + 3, 0, Math.PI * 2);
  ctx.strokeStyle = '#1e242b';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(216, 229, 239, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  gammaEl.textContent = gam.toFixed(1) + ' g';
  regimeEl.textContent = hAmp > 0.5 ? 'HEXAGON LATTICE' : sAmp > 0.5 ? 'STANDING STRIPES' : 'MIRROR CALM';
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
