/**
 * Datamosh row smear. The headline lives on an offscreen canvas; every frame it is blitted
 * back in horizontal bands. A corruption burst shoves macroblocks of rows sideways — with
 * ghost copies, stretch and cyan/magenta fringe like a broken video P-frame — and between
 * bursts the offsets decay so the rows heal sharp. Timing is wall-clock, so it behaves the
 * same under the slow verification renderer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'DATAMOSH';
const SUBLINE = 'P-FRAME LOST — ROWS SMEARING';
const BANDS = 60; // horizontal bands the artwork is cut into
const BURST_EVERY = 1.05; // seconds between corruption bursts
const BURST_LEN = 0.5; // seconds each burst lasts
const HEAL_RATE = 11; // exponential heal rate of row offsets per second
const REFRESH = 0.07; // seconds between macroblock re-randomises during a burst
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trEl = document.querySelector('[data-tr]');
const brEl = document.querySelector('[data-br]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);

const art = document.createElement('canvas');
let tintM = null;
let tintC = null;
let W = 0;
let H = 0;
let bandH = 0;
let off = new Float32Array(BANDS);
let stretch = new Float32Array(BANDS).fill(1);
const ghost = new Uint8Array(BANDS);
const fringe = new Uint8Array(BANDS);

await document.fonts.load('900 100px "Mona Sans Var"');
await document.fonts.ready;

function tint(color) {
  const c = document.createElement('canvas');
  c.width = art.width;
  c.height = art.height;
  const g = c.getContext('2d');
  g.drawImage(art, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bandH = H / BANDS;

  art.width = canvas.width;
  art.height = canvas.height;
  const g = art.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 100;
  g.font = '900 100px "Mona Sans Var", sans-serif';
  size = Math.min(100 * ((W * 0.84) / g.measureText(HEADLINE).width), H * 0.3);
  g.font = `900 ${Math.round(size)}px "Mona Sans Var", sans-serif`;
  g.fillText(HEADLINE, W / 2, H * 0.4);
  g.fillRect(W * 0.08, H * 0.52, W * 0.84, 2);
  g.font = `500 ${Math.max(12, Math.round(W * 0.014))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  g.fillText(SUBLINE, W / 2, H * 0.6);
  tintM = tint('#ff2f92');
  tintC = tint('#21e6ff');
}

function corrupt() {
  off.fill(0);
  stretch.fill(1);
  ghost.fill(0);
  fringe.fill(0);
  const groups = 3 + Math.floor(Math.random() * 3);
  for (let g = 0; g < groups; g++) {
    const a = Math.floor(Math.random() * BANDS);
    const len = 2 + Math.floor(Math.random() * 6);
    const o = (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 150);
    const st = Math.random() < 0.35 ? 1.03 + Math.random() * 0.07 : 1;
    const gh = Math.random() < 0.6 ? 1 : 0;
    const fr = Math.random() < 0.7 ? 1 : 0;
    for (let b = a; b < Math.min(BANDS, a + len); b++) {
      off[b] = o;
      stretch[b] = st;
      ghost[b] = gh;
      fringe[b] = fr;
    }
  }
}

let lastMs = 0;
let lastCorrupt = 0;
let wasBurst = false;
let hudCount = 0;

function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const t = nowMs / 1000;
  const cycle = (t + 0.62) % BURST_EVERY;
  const inBurst = cycle < BURST_LEN;
  if (inBurst) {
    if (!wasBurst || nowMs - lastCorrupt > REFRESH * 1000) {
      corrupt();
      lastCorrupt = nowMs;
    }
  } else {
    // heal in wall-clock sub-steps so slow renderers decay at the same rate
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    const decay = Math.exp((-HEAL_RATE * dt) / steps);
    for (let s = 0; s < steps; s++) {
      for (let b = 0; b < BANDS; b++) off[b] *= decay;
    }
  }
  wasBurst = inBurst;

  ctx.clearRect(0, 0, W, H);
  let maxOff = 0;
  let maxBand = 0;
  for (let b = 0; b < BANDS; b++) {
    const o = off[b];
    if (Math.abs(o) > Math.abs(maxOff)) {
      maxOff = o;
      maxBand = b;
    }
    const dx = o + Math.sin(t * 1.35 + b * 0.31) * 1.2;
    const sy = b * bandH * DPR;
    const sh = bandH * DPR + 1;
    const st = stretch[b];
    const live = Math.abs(o) > 2;
    if (live && fringe[b]) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.4;
      ctx.drawImage(tintC, 0, sy, art.width, sh, dx + 3.5, b * bandH, W * st, bandH + 0.5);
      ctx.drawImage(tintM, 0, sy, art.width, sh, dx - 3.5, b * bandH, W * st, bandH + 0.5);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(art, 0, sy, art.width, sh, dx, b * bandH, W * st, bandH + 0.5);
    if (live && ghost[b]) {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(art, 0, sy, art.width, sh, dx * 0.5, b * bandH, W * st, bandH + 0.5);
      ctx.globalAlpha = 1;
    }
  }

  if ((hudCount = (hudCount + 1) % 6) === 0) {
    const heal = Math.round(100 * (1 - Math.min(1, Math.abs(maxOff) / 160)));
    trEl.textContent = inBurst ? 'P-FRAME LOST' : 'SIGNAL OK';
    brEl.textContent = `BAND ${String(maxBand).padStart(3, '0')} · ${
      maxOff >= 0 ? '+' : '−'
    }${String(Math.round(Math.abs(maxOff))).padStart(3, '0')}PX · ${
      inBurst ? 'CORRUPT' : `HEAL ${heal}%`
    }`;
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(build).observe(hero);
build();
requestAnimationFrame(frame);
