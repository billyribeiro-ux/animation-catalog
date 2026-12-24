/**
 * Lift, gamma, gain — three print wheels over one film still.
 *
 * Dragging left across the deck scrubs a paired grade: the shadows puck first swings toward
 * teal (a lift), the highlights puck follows toward warm (a gain), each chip reads its shift
 * in degrees, and the still is regraded live through shadow- and highlight-masked screen and
 * multiply passes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 300;     // px of drag for the full pass
const TEAL_HUE = 187;       // deg: the hue the shadows are pushed toward
const AMBER_HUE = 39;       // deg: the hue the highlights are pushed toward
const TEAL_RGB = [63, 182, 201];
const AMBER_RGB = [229, 160, 74];
const LIFT_SPAN = 0.55;     // share of the drag that completes the shadow lift
const GAIN_START = 0.5;     // share of the drag where the highlight gain begins
const GAIN_AMOUNT = 0.9;    // highlight push at full drag
const LIFT_STRENGTH = 0.55; // screen strength of the teal lift at full push
const GAIN_STRENGTH = 0.68; // multiply strength of the amber gain at full push
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5);

const grade = { D: 0 };
const mags = () => ({
  mS: ss(grade.D / LIFT_SPAN),
  mH: GAIN_AMOUNT * ss((grade.D - GAIN_START) / (1 - GAIN_START)),
});

const still = document.querySelector('[data-still]');
const sctx = still.getContext('2d');
const wheels = {
  s: document.querySelector('[data-wheel="s"]'),
  m: document.querySelector('[data-wheel="m"]'),
  h: document.querySelector('[data-wheel="h"]'),
};
const chips = {
  s: document.querySelector('[data-deg="s"]'),
  m: document.querySelector('[data-deg="m"]'),
  h: document.querySelector('[data-deg="h"]'),
};
const deck = document.querySelector('[data-deck]');
const fill = document.querySelector('[data-fill]');
const play = document.querySelector('[data-play]');
const gradePill = document.querySelector('[data-grade]');
const tick1 = document.querySelector('[data-tick="1"]');
const tick2 = document.querySelector('[data-tick="2"]');

let SW = 2, SH = 2;
let BASE = null, TEAL = null, AMBER = null, GRAIN = null, VIG = null;
let lastKey = '';

const img = new Image();
img.src = '/assets/abstract-05.jpg';
const noise = new Image();
noise.src = '/assets/noise.png';
const load = (im) => new Promise((res) => {
  if (im.complete && im.naturalWidth) res();
  else {
    im.onload = () => res();
    im.onerror = () => res();
  }
});

function sizeStill() {
  const r = still.getBoundingClientRect();
  SW = Math.max(2, Math.round(r.width));
  SH = Math.max(2, Math.round(r.height));
  const d = dpr();
  still.width = Math.round(SW * d);
  still.height = Math.round(SH * d);
  sctx.setTransform(d, 0, 0, d, 0, 0);
  lastKey = '';
  if (BASE) buildLayers();
}

function buildLayers() {
  if (!img.naturalWidth) return;
  BASE = document.createElement('canvas');
  BASE.width = SW; BASE.height = SH;
  const b = BASE.getContext('2d');
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const s = Math.max(SW / iw, SH / ih);
  b.drawImage(img, (SW - iw * s) / 2, (SH - ih * s) / 2, iw * s, ih * s);

  const px = b.getImageData(0, 0, SW, SH).data;
  const mk = (w) => {
    const c = document.createElement('canvas');
    c.width = SW; c.height = SH;
    const g = c.getContext('2d');
    const out = g.createImageData(SW, SH);
    const o = out.data;
    for (let i = 0, j = 0; i < px.length; i += 4, j += 4) {
      const L = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
      const v = Math.round(255 * w(L));
      o[j] = o[j + 1] = o[j + 2] = v;
      o[j + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    return c;
  };
  const shadow = mk((L) => Math.pow(clamp((0.52 - L) / 0.32, 0, 1), 1.15));
  const high = mk((L) => Math.pow(clamp((L - 0.46) / 0.34, 0, 1), 1.15));
  const tint = (rgb, mask) => {
    const c = document.createElement('canvas');
    c.width = SW; c.height = SH;
    const g = c.getContext('2d');
    g.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    g.fillRect(0, 0, SW, SH);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
    return c;
  };
  TEAL = tint(TEAL_RGB, shadow);
  AMBER = tint(AMBER_RGB, high);

  VIG = sctx.createRadialGradient(SW / 2, SH * 0.42, SH * 0.3, SW / 2, SH * 0.5, Math.max(SW, SH) * 0.75);
  VIG.addColorStop(0, 'rgba(0,0,0,0)');
  VIG.addColorStop(1, 'rgba(6,10,14,0.34)');
  lastKey = '';
}

function renderStill(mS, mH) {
  const key = `${Math.round(mS * 200)}|${Math.round(mH * 200)}`;
  if (key === lastKey) return;
  lastKey = key;
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  if (BASE) sctx.drawImage(BASE, 0, 0);
  else {
    sctx.fillStyle = '#20262d';
    sctx.fillRect(0, 0, SW, SH);
  }
  if (TEAL && mS > 0.004) {
    sctx.globalCompositeOperation = 'screen';
    sctx.globalAlpha = LIFT_STRENGTH * mS;
    sctx.drawImage(TEAL, 0, 0);
  }
  if (AMBER && mH > 0.004) {
    sctx.globalCompositeOperation = 'multiply';
    sctx.globalAlpha = GAIN_STRENGTH * mH;
    sctx.drawImage(AMBER, 0, 0);
  }
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  if (VIG) {
    sctx.fillStyle = VIG;
    sctx.fillRect(0, 0, SW, SH);
  }
  if (GRAIN) {
    sctx.globalAlpha = 0.05;
    sctx.fillStyle = GRAIN;
    sctx.fillRect(0, 0, SW, SH);
    sctx.globalAlpha = 1;
  }
  sctx.strokeStyle = 'rgba(255,255,255,0.1)';
  sctx.lineWidth = 1;
  sctx.strokeRect(0.5, 0.5, SW - 1, SH - 1);
}

function drawWheel(key, m, hueDeg, rgb) {
  const cv = wheels[key];
  const S = cv.clientWidth || 104;
  const d = dpr();
  const bw = Math.round(S * d);
  if (cv.width !== bw) {
    cv.width = bw;
    cv.height = bw;
  }
  const g = cv.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, S, S);
  const c = S / 2, R = S / 2 - 4;
  g.beginPath();
  g.arc(c, c, R, 0, TAU);
  g.fillStyle = '#2a323b';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = '#49545f';
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  g.beginPath();
  g.arc(c, c, R * 0.62, 0, TAU);
  g.stroke();
  g.beginPath();
  g.arc(c, c, R * 0.3, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.beginPath();
  g.moveTo(c - R, c);
  g.lineTo(c + R, c);
  g.moveTo(c, c - R);
  g.lineTo(c, c + R);
  g.stroke();
  if (m > 0.02) {
    const a = (hueDeg * Math.PI) / 180;
    const dx = Math.cos(a), dy = -Math.sin(a);
    g.beginPath();
    g.moveTo(c + dx * (R - 1), c + dy * (R - 1));
    g.lineTo(c + dx * (R - 9), c + dy * (R - 9));
    g.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.6)`;
    g.lineWidth = 2;
    g.stroke();
    const r = (R - 11) * m;
    const px = c + dx * r, py = c + dy * r;
    g.beginPath();
    g.moveTo(c, c);
    g.lineTo(px, py);
    g.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`;
    g.lineWidth = 1.5;
    g.stroke();
    const k = clamp(m * 2.2, 0, 1);
    const pr = Math.max(4, S * 0.077);
    g.beginPath();
    g.arc(px, py, pr, 0, TAU);
    g.fillStyle = `rgb(${Math.round(lerp(147, rgb[0], k))},${Math.round(lerp(159, rgb[1], k))},${Math.round(lerp(172, rgb[2], k))})`;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#eef2f6';
    g.stroke();
  } else {
    g.beginPath();
    g.arc(c, c, Math.max(3.5, S * 0.055), 0, TAU);
    g.fillStyle = '#939fac';
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = '#eef2f6';
    g.stroke();
  }
  g.beginPath();
  g.arc(c, c, 2, 0, TAU);
  g.fillStyle = '#5c6873';
  g.fill();
}

let lastS = '', lastH = '', lastPill = '', lastPlay = -1;
function syncDom(mS, mH, D) {
  const s = mS > 0.02 ? `TEAL ${Math.round(TEAL_HUE * mS)}°` : '0°';
  if (s !== lastS) {
    lastS = s;
    chips.s.textContent = s;
    chips.s.style.color = mS > 0.02 ? 'rgb(76,195,212)' : '#8d99a5';
  }
  const h = mH > 0.02 ? `AMBER ${Math.round(AMBER_HUE * mH)}°` : '0°';
  if (h !== lastH) {
    lastH = h;
    chips.h.textContent = h;
    chips.h.style.color = mH > 0.02 ? 'rgb(232,169,79)' : '#8d99a5';
  }
  const pill = `GRADE ${Math.round(D * 100)}%`;
  if (pill !== lastPill) {
    lastPill = pill;
    gradePill.textContent = pill;
  }
  const pct = Math.round(D * 1000);
  if (pct !== lastPlay) {
    lastPlay = pct;
    fill.style.width = `${D * 100}%`;
    play.style.left = `${D * 100}%`;
    tick1.classList.toggle('on1', D >= 0.26);
    tick2.classList.toggle('on2', D >= 0.74);
  }
}

let dragging = false, startX = 0, baseD = 0;
deck.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  baseD = grade.D;
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  grade.D = clamp(baseD + (startX - e.clientX) / DRAG_RANGE, 0, 1);
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointercancel', () => { dragging = false; });

function frame() {
  const { mS, mH } = mags();
  renderStill(mS, mH);
  drawWheel('s', mS, TEAL_HUE, TEAL_RGB);
  drawWheel('m', 0, TEAL_HUE, TEAL_RGB);
  drawWheel('h', mH, AMBER_HUE, AMBER_RGB);
  syncDom(mS, mH, grade.D);
  requestAnimationFrame(frame);
}

sizeStill();
requestAnimationFrame(frame);
window.addEventListener('resize', sizeStill);
Promise.all([load(img), load(noise)]).then(() => {
  GRAIN = sctx.createPattern(noise, 'repeat');
  buildLayers();
});
