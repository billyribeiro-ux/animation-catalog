/**
 * Hydraulic press cycle. The ram runs one crushing cycle per letter of the headline:
 * it descends, the glyph pancakes to a slab with material bulging past the plate edges,
 * then on the upstroke the next glyph springs up beneath and locks into the line. After
 * the last letter a staggered rebound restores the whole word. Pure canvas, one clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'CRUSH'; // the headline run through the press
const T0 = 0.15; // seconds before the first crush begins
const DESCEND_S = 0.45; // seconds the ram takes to come down
const HOLD_S = 0.15; // seconds it dwells at full pressure
const RISE_S = 0.28; // seconds the upstroke takes
const SPRING_S = 0.17; // seconds the next glyph takes to spring up
const CRUSH_SCALE = 0.14; // the flattened letter keeps this share of its height
const BULGE = 0.34; // extra width per unit of lost height (material past the plate)
const REB_DELAY = 0.35; // seconds before the rebound starts
const REB_S = 0.5; // seconds one crushed letter takes to spring back
const REB_STAG = 0.09; // seconds between letters in the rebound
const HOLD_WORD_S = 1.9; // seconds the restored headline holds before the loop restarts
// ---------------------------------------------------------------------------------------------

const N = WORD.length;
const CYCLE = DESCEND_S + HOLD_S + RISE_S + SPRING_S;
const PRESS_START = T0 + N * CYCLE;
const LOOP = PRESS_START + REB_DELAY + REB_S + (N - 1) * REB_STAG + HOLD_WORD_S;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 * t - 2) * (2 * t - 2) / 2);
const easeOutBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let glyphFont = '';
let monoFont = '';
let LETTER_H = 190;
let ADV = 196;
let plateW = 176;
let anvilY = 540;
let topY = 245;
let cxWord = 640;
const wordHalf = () => ((N - 1) * ADV + plateW) / 2;
const slotX = (i) => cxWord + (i - (N - 1) / 2) * ADV;
const land = () => anvilY - LETTER_H * CRUSH_SCALE;

// debris specks: fixed directions per letter, drawn as a pure function of time since impact
const DEBRIS = [];
for (let k = 0; k < N; k++) {
  const arr = [];
  for (let j = 0; j < 10; j++) arr.push({ ang: Math.random() * Math.PI - Math.PI, sp: 150 + Math.random() * 260 });
  DEBRIS.push(arr);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  LETTER_H = 190 * u;
  ADV = 196 * u;
  plateW = 176 * u;
  glyphFont = `900 ${Math.round(255 * u)}px "Mona Sans Var", "Inter Var", sans-serif`;
  monoFont = `500 ${Math.round(16 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  anvilY = H * 0.75;
  topY = H * 0.34;
  cxWord = W * 0.5;
}

function cycleAt(t) {
  if (t < T0 || t >= PRESS_START) return -1;
  return Math.min(N - 1, Math.floor((t - T0) / CYCLE));
}

function plateBottom(t) {
  const k = cycleAt(t);
  if (k < 0) return topY;
  const c = t - T0 - k * CYCLE;
  if (c < DESCEND_S) return lerp(topY, land(), easeInOut(c / DESCEND_S));
  if (c < DESCEND_S + HOLD_S) return land();
  if (c < DESCEND_S + HOLD_S + RISE_S) return lerp(land(), topY, easeOut((c - DESCEND_S - HOLD_S) / RISE_S));
  return topY;
}

function plateX(t) {
  const k = cycleAt(t);
  if (k >= 0) return slotX(k);
  if (t >= PRESS_START) return lerp(slotX(N - 1), cxWord, Math.min(1, (t - PRESS_START) / 0.5));
  return slotX(0);
}

function pressure(t) {
  const k = cycleAt(t);
  if (k < 0) return 0;
  const c = t - T0 - k * CYCLE;
  if (c < DESCEND_S) return 0.15 + 0.85 * (c / DESCEND_S) ** 2;
  if (c < DESCEND_S + HOLD_S) return 1;
  if (c < DESCEND_S + HOLD_S + RISE_S + SPRING_S) {
    return Math.max(0.05, 1 - 0.95 * ((c - DESCEND_S - HOLD_S) / (RISE_S + SPRING_S)));
  }
  return 0;
}

// Per-letter vertical scale: spring in, get crushed under the plate, stay flat, rebound.
function letterSy(k, t) {
  const cs = T0 + k * CYCLE;
  const born = cs - SPRING_S;
  if (k > 0 && t < born) return null;
  const rbAt = PRESS_START + REB_DELAY + k * REB_STAG;
  let sy;
  if (k > 0 && t < cs) {
    sy = easeOutBack(clamp((t - born) / SPRING_S, 0, 1));
  } else if (t < rbAt) {
    if (t < cs + DESCEND_S + HOLD_S) {
      sy = clamp((anvilY - plateBottom(t)) / LETTER_H, CRUSH_SCALE, 1);
    } else {
      sy = CRUSH_SCALE + 0.04;
    }
  } else if (t < rbAt + REB_S) {
    sy = lerp(CRUSH_SCALE, 1, easeOutBack((t - rbAt) / REB_S));
  } else {
    sy = 1;
  }
  return clamp(sy, 0.06, 1.2);
}

function drawBackdrop() {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#22262d');
  bg.addColorStop(1, '#171a20');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // wall panels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 2 * u;
  for (let x = W * 0.06; x < W; x += 130 * u) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, anvilY);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0, anvilY + 64 * u, W, H - anvilY - 64 * u);
}

function drawMachine(t, pr) {
  const colL = cxWord - wordHalf() - 84 * u;
  const colR = cxWord + wordHalf() + 84 * u;
  const barTop = H * 0.1;
  const barH = 84 * u;
  const px = plateX(t);
  const pb = plateBottom(t);
  // columns
  ctx.fillStyle = '#32373f';
  ctx.fillRect(colL - 16 * u, barTop + barH, 32 * u, anvilY - barTop - barH);
  ctx.fillRect(colR - 16 * u, barTop + barH, 32 * u, anvilY - barTop - barH);
  ctx.fillStyle = '#454b55';
  ctx.fillRect(colL - 16 * u, barTop + barH, 9 * u, anvilY - barTop - barH);
  ctx.fillRect(colR - 16 * u, barTop + barH, 9 * u, anvilY - barTop - barH);
  // crossbar
  ctx.fillStyle = '#3a3f49';
  ctx.fillRect(colL - 32 * u, barTop, colR - colL + 64 * u, barH);
  ctx.fillStyle = '#484e59';
  ctx.fillRect(colL - 32 * u, barTop, colR - colL + 64 * u, 12 * u);
  ctx.fillStyle = '#262a31';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(colL + 26 * u + i * ((colR - colL - 52 * u) / 5), barTop + barH * 0.66, 6 * u, 0, TAU);
    ctx.fill();
  }
  // gauge
  const gx = cxWord - 200 * u;
  const gy = barTop + barH / 2;
  const gr = 30 * u;
  ctx.fillStyle = '#1d2127';
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#565d68';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.strokeStyle = '#c33';
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  ctx.arc(gx, gy, gr - 7 * u, (-125 * Math.PI) / 180 + Math.PI / 2, (125 * Math.PI) / 180 + Math.PI / 2);
  ctx.stroke();
  ctx.strokeStyle = '#8a93a0';
  ctx.lineWidth = 1.5 * u;
  for (let i = 0; i <= 8; i++) {
    const a = (lerp(-125, 125, i / 8) * Math.PI) / 180 + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * (gr - 11 * u), gy + Math.sin(a) * (gr - 11 * u));
    ctx.lineTo(gx + Math.cos(a) * (gr - 4 * u), gy + Math.sin(a) * (gr - 4 * u));
    ctx.stroke();
  }
  const na = (lerp(-125, 125, pr) * Math.PI) / 180 + Math.PI / 2 + Math.sin(t * 30) * 0.02 * pr;
  ctx.strokeStyle = '#e05252';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(na) * (gr - 8 * u), gy + Math.sin(na) * (gr - 8 * u));
  ctx.stroke();
  // tonnage readout
  ctx.font = monoFont;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc437';
  ctx.fillText(`${(pr * 18.4).toFixed(1)} t`, cxWord + 130 * u, gy - 12 * u);
  ctx.fillStyle = '#9aa3ae';
  ctx.fillText(`CYCLE ${Math.max(0, cycleAt(t)) + 1}/${N}`, cxWord + 130 * u, gy + 12 * u);
  // hydraulic shaft and ram plate
  ctx.fillStyle = '#4a505a';
  ctx.fillRect(px - 27 * u, barTop + barH, 54 * u, pb - 44 * u - (barTop + barH));
  ctx.fillStyle = '#555c67';
  ctx.fillRect(px - 10 * u, barTop + barH, 20 * u, pb - 44 * u - (barTop + barH));
  ctx.fillStyle = '#22262c';
  ctx.fillRect(px - plateW / 2, pb - 44 * u, plateW, 44 * u);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px - plateW / 2, pb - 44 * u, plateW, 44 * u);
  ctx.clip();
  ctx.fillStyle = '#ffc437';
  for (let i = -1; i < 9; i++) {
    ctx.save();
    ctx.translate(px - plateW / 2 + i * 30 * u, pb - 22 * u);
    ctx.rotate(-0.55);
    ctx.fillRect(-9 * u, -48 * u, 15 * u, 96 * u);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = '#12151a';
  ctx.lineWidth = 2.5 * u;
  ctx.strokeRect(px - plateW / 2, pb - 44 * u, plateW, 44 * u);
  // anvil and floor
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(cxWord - wordHalf() - 46 * u, anvilY, wordHalf() * 2 + 92 * u, 64 * u);
  ctx.fillStyle = '#3b414b';
  ctx.fillRect(cxWord - wordHalf() - 46 * u, anvilY, wordHalf() * 2 + 92 * u, 8 * u);
}

function drawLetters(t) {
  ctx.font = glyphFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let k = 0; k < N; k++) {
    const sy = letterSy(k, t);
    if (sy === null) continue;
    const sx = 1 + BULGE * (1 - Math.min(1, sy));
    const squeezed = 1 - Math.min(1, sy);
    ctx.save();
    ctx.translate(slotX(k), anvilY);
    ctx.scale(sx, sy);
    ctx.fillStyle = squeezed > 0.55 ? '#ffe08d' : squeezed > 0.3 ? '#ffc437' : '#e2ab2c';
    ctx.fillText(WORD[k], 0, 0);
    ctx.restore();
    // material bulging past the plate edges
    if (squeezed > 0.35 && plateBottom(t) > anvilY - LETTER_H - 14 * u) {
      const px = plateX(t);
      const py = plateBottom(t) - 5 * u;
      ctx.fillStyle = '#d9a41f';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px + side * (plateW / 2 + 3 * u), py, (12 + 30 * squeezed) * u, (6 + 15 * squeezed) * u, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
}

function drawDebris(t) {
  for (let k = 0; k < N; k++) {
    const imp = T0 + k * CYCLE + DESCEND_S;
    const q = t - imp;
    if (q <= 0 || q > 0.5) continue;
    ctx.fillStyle = `rgba(255, 196, 55, ${1 - q / 0.5})`;
    for (const s of DEBRIS[k]) {
      const x = slotX(k) + Math.cos(s.ang) * s.sp * q * u;
      const y = anvilY - 24 * u - Math.sin(Math.abs(s.ang)) * s.sp * q * u + 420 * q * q * u;
      ctx.beginPath();
      ctx.arc(x, y, 3 * u, 0, TAU);
      ctx.fill();
    }
  }
}

let lastNow = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  lastNow = now;
  const t = now % LOOP;
  drawBackdrop();
  drawMachine(t, pressure(t));
  drawLetters(t);
  drawDebris(t);
  requestAnimationFrame(frame);
}

await Promise.all([document.fonts.load('900 200px "Mona Sans Var"'), document.fonts.ready]);
layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
