/**
 * Ice core on a light table. A translucent cylinder of glacier ice slides under a scan head;
 * annual bands brighten where they have been read, the ash horizon flashes an amber tag as it
 * passes, a CO2 trace draws along the bottom, and the depth and CO2 readouts tick down the
 * column. One scene clock drives the whole pass; the loop fades and starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_TIME = 9.0; // seconds for the whole core to pass the scan head
const HOLD_TIME = 1.6;  // seconds the finished scan holds before the reset
const FADE_TIME = 1.0;  // seconds of fade at the loop point
const WARMUP = 0.8;     // seconds of scan already done when the page opens
const DEPTH_MIN = 40;   // metres at the top of the column
const DEPTH_MAX = 3188; // metres at the bottom of the column
const ASH_DEPTH = 1093; // depth of the ash horizon
const CORE_LEN = 0.78;  // core length as a share of the viewport width
const BANDS = 72;       // annual bands in the section
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const LOOP = SLIDE_TIME + HOLD_TIME + FADE_TIME;
const O_ASH = (ASH_DEPTH - DEPTH_MIN) / (DEPTH_MAX - DEPTH_MIN);
const co2At = (o) => 402 - 218 * o + Math.sin(o * 22) * 9;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1, h = 1, u = 1;
let headX = 0, coreY = 0, coreH = 0, coreL = 0;
let table = null, bodyGrad = null, vignette = null, headGlow = null, glowSprite = null;
const bandOff = new Float32Array(BANDS + 1);
const co2Arr = new Float32Array(BANDS + 1);
const bandCol = new Array(BANDS);
let ashK = 0;

let seed = 37;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
  headX = w * 0.56;
  coreY = h * 0.47; coreH = h * 0.22; coreL = CORE_LEN * w;

  table = ctx.createRadialGradient(w * 0.5, h * 0.46, h * 0.1, w * 0.5, h * 0.46, Math.max(w, h) * 0.72);
  table.addColorStop(0, '#faf9f4'); table.addColorStop(0.62, '#f1eee6'); table.addColorStop(1, '#ded9cc');
  bodyGrad = ctx.createLinearGradient(0, coreY, 0, coreY + coreH);
  bodyGrad.addColorStop(0, '#b4d6ec'); bodyGrad.addColorStop(0.45, '#84b4d8'); bodyGrad.addColorStop(1, '#5f8db6');
  headGlow = ctx.createLinearGradient(headX - 240 * u, 0, headX, 0);
  headGlow.addColorStop(0, 'rgba(255,255,255,0)'); headGlow.addColorStop(1, 'rgba(255,255,255,0.34)');
  vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(58,52,40,0)'); vignette.addColorStop(1, 'rgba(58,52,40,0.22)');

  // annual layers thin with depth; band colours and CO2 values are fixed per band
  seed = 37;
  const weights = [];
  let total = 0;
  for (let k = 0; k < BANDS; k++) {
    const wgt = 0.45 + 1.25 * (1 - k / BANDS) * (0.75 + rnd() * 0.5);
    weights.push(wgt); total += wgt;
  }
  let acc = 0;
  for (let k = 0; k < BANDS; k++) { bandOff[k] = acc / total; acc += weights[k]; }
  bandOff[BANDS] = 1;
  for (let k = 0; k < BANDS; k++) {
    const o = (bandOff[k] + bandOff[k + 1]) / 2;
    co2Arr[k] = co2At(o) + (rnd() - 0.5) * 5;
    bandCol[k] = `hsl(206 40% ${(64 - 14 * o + (rnd() - 0.5) * 5).toFixed(1)}%)`;
    if (o <= O_ASH) ashK = k;
  }
  co2Arr[BANDS] = co2At(1);

  glowSprite = document.createElement('canvas');
  glowSprite.width = 64; glowSprite.height = 64;
  const g = glowSprite.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  rg.addColorStop(0, 'rgba(120,200,255,0.8)'); rg.addColorStop(1, 'rgba(120,200,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
}

function render(t) {
  const oNow = clamp01(t / SLIDE_TIME);
  const x0 = headX - oNow * coreL;
  const depthNow = DEPTH_MIN + (DEPTH_MAX - DEPTH_MIN) * oNow;
  const midY = coreY + coreH / 2;
  const fadeOut = clamp01((t - (LOOP - FADE_TIME)) / FADE_TIME);
  const fadeIn = clamp01(1 - t / 0.35);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = table; ctx.fillRect(0, 0, w, h);

  // light table guide line and registration marks
  ctx.strokeStyle = 'rgba(60,70,84,0.14)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.03, midY); ctx.lineTo(w * 0.97, midY);
  ctx.moveTo(w * 0.03, h * 0.09); ctx.lineTo(w * 0.03, h * 0.15);
  ctx.moveTo(w * 0.97, h * 0.09); ctx.lineTo(w * 0.97, h * 0.15);
  ctx.stroke();

  // shadow under the core
  ctx.fillStyle = 'rgba(40,48,64,0.15)';
  ctx.beginPath(); ctx.roundRect(x0 + 8, coreY + coreH * 1.12, coreL - 16, coreH * 0.24, 12); ctx.fill();

  // cylinder body and annual bands
  ctx.beginPath(); ctx.roundRect(x0, coreY, coreL, coreH, coreH * 0.44);
  ctx.fillStyle = bodyGrad; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, coreY, coreL, coreH, coreH * 0.44); ctx.clip();
  const ashW = bandOff[ashK + 1] - bandOff[ashK];
  for (let k = 0; k < BANDS; k++) {
    const bx = x0 + bandOff[k] * coreL;
    const bw = (bandOff[k + 1] - bandOff[k]) * coreL;
    if (bx + bw < -4 || bx > w + 4) continue;
    ctx.fillStyle = k === ashK ? '#3e434b' : bandCol[k];
    ctx.fillRect(bx, coreY, bw + 0.6, coreH);
  }
  ctx.fillStyle = 'rgba(18,40,66,0.15)';
  for (let k = 1; k < BANDS; k++) {
    const bx = x0 + bandOff[k] * coreL;
    if (bx < -2 || bx > w + 2) continue;
    ctx.fillRect(bx, coreY, 1, coreH);
  }
  // amber edges on the ash horizon
  const ax = x0 + bandOff[ashK] * coreL;
  ctx.fillStyle = 'rgba(216,140,52,0.95)';
  ctx.fillRect(ax - 1.5, coreY, 3, coreH);
  ctx.fillRect(ax + ashW * coreL - 1.5, coreY, 3, coreH);
  // scanned sheen left of the head
  const scw = Math.min(headX - x0, coreL);
  if (scw > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x0, coreY, scw, coreH);
    ctx.fillStyle = headGlow;
    ctx.fillRect(Math.max(x0, headX - 240 * u), coreY, Math.min(scw, 240 * u), coreH);
  }
  ctx.restore();

  // end caps and specular streak
  ctx.fillStyle = 'rgba(222,240,251,0.9)';
  ctx.beginPath(); ctx.ellipse(x0, midY, coreH * 0.15, coreH / 2, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x0 + coreL, midY, coreH * 0.15, coreH / 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.roundRect(x0 + coreH * 0.24, coreY + coreH * 0.1, coreL - coreH * 0.48, coreH * 0.08, 6); ctx.fill();

  // the scan head
  ctx.globalAlpha = 0.5;
  ctx.drawImage(glowSprite, headX - 46 * u, midY - 46 * u, 92 * u, 92 * u);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#2e7fb8'; ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(headX, coreY - 30 * u); ctx.lineTo(headX, coreY + coreH + 30 * u);
  ctx.stroke();
  ctx.fillStyle = '#2e7fb8';
  ctx.beginPath();
  ctx.moveTo(headX - 9 * u, coreY - 30 * u); ctx.lineTo(headX + 9 * u, coreY - 30 * u); ctx.lineTo(headX, coreY - 18 * u);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(headX - 9 * u, coreY + coreH + 30 * u); ctx.lineTo(headX + 9 * u, coreY + coreH + 30 * u); ctx.lineTo(headX, coreY + coreH + 18 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(46,90,120,0.85)';
  ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('SCAN HEAD', headX, coreY + coreH + 52 * u);

  // the ash horizon flashes as it crosses the head
  const dAsh = oNow - O_ASH;
  if (dAsh > -0.08 && dAsh < 0.025) {
    const pulse = 1 - Math.min(1, Math.abs(dAsh) / 0.08);
    ctx.strokeStyle = `rgba(224,148,48,${(0.9 * pulse).toFixed(3)})`;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.ellipse(headX, midY, (34 + (1 - pulse) * 70) * u, (26 + (1 - pulse) * 52) * u, 0, 0, TAU);
    ctx.stroke();
  }
  // the amber tag rides with the core once the horizon has been read
  if (dAsh > 0) {
    const tagX = x0 + O_ASH * coreL + ashW * coreL / 2;
    if (tagX > -80 && tagX < w + 80) {
      ctx.globalAlpha = Math.min(1, dAsh / 0.02);
      ctx.fillStyle = '#d88c34';
      ctx.beginPath(); ctx.roundRect(tagX - 52 * u, coreY - 40 * u, 104 * u, 26 * u, 6 * u); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${Math.round(11.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('ASH · 1093 m', tagX, coreY - 40 * u + 13 * u + 1);
      ctx.strokeStyle = 'rgba(216,140,52,0.9)'; ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.moveTo(tagX, coreY - 14 * u); ctx.lineTo(tagX, coreY - 2 * u); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // the record so far: a fixed CO2 trace along the bottom
  const sx0 = w * 0.07, sx1 = w * 0.93, sy = h * 0.865, sh2 = h * 0.07;
  ctx.fillStyle = 'rgba(46,58,72,0.12)';
  ctx.fillRect(sx0, sy, sx1 - sx0, 2);
  const upto = Math.min(BANDS, Math.floor(oNow * BANDS + 0.0001));
  if (upto > 0) {
    ctx.strokeStyle = '#2e7fb8'; ctx.lineWidth = 2 * u;
    ctx.beginPath();
    for (let k = 0; k <= upto; k++) {
      const px = sx0 + bandOff[k] * (sx1 - sx0);
      const py = sy - ((co2Arr[k] - 165) / 250) * sh2;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#1d4f74';
    ctx.beginPath();
    ctx.arc(sx0 + oNow * (sx1 - sx0), sy - ((co2At(oNow) - 165) / 250) * sh2, 3.5 * u, 0, TAU);
    ctx.fill();
  }
  if (oNow > O_ASH - 0.01) {
    const tx = sx0 + O_ASH * (sx1 - sx0);
    ctx.fillStyle = '#d88c34';
    ctx.fillRect(tx - 1.5, sy - sh2 - 8, 3, sh2 + 10);
    ctx.font = `500 ${Math.round(10.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(150,96,36,0.95)';
    ctx.fillText('ASH', tx, sy - sh2 - 14);
  }
  ctx.font = `500 ${Math.round(10.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(90,100,112,0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('CO2 ppm — the record so far', sx0, sy - sh2 - 14);
  ctx.fillText(`${DEPTH_MIN} m`, sx0, sy + 18 * u);
  ctx.textAlign = 'right';
  ctx.fillText(`${DEPTH_MAX} m`, sx1, sy + 18 * u);

  // readout panel
  const pw = 250 * u, ph2 = 108 * u, px = w - pw - w * 0.05, py = h * 0.1;
  ctx.fillStyle = 'rgba(252,251,247,0.85)';
  ctx.strokeStyle = 'rgba(120,128,138,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph2, 10 * u); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#232a33';
  ctx.font = `600 ${Math.round(13 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`DEPTH  ${depthNow.toFixed(1)} m`, px + 18 * u, py + 30 * u);
  ctx.fillText(`CO2  ${Math.round(co2At(oNow))} ppm`, px + 18 * u, py + 56 * u);
  ctx.fillText(`BAND  ${String(Math.min(BANDS, Math.round(oNow * BANDS))).padStart(3, '0')} / ${BANDS}`, px + 18 * u, py + 82 * u);
  ctx.fillStyle = 'rgba(46,58,72,0.14)';
  ctx.fillRect(px + 18 * u, py + ph2 - 14 * u, pw - 36 * u, 3 * u);
  ctx.fillStyle = 'rgba(46,127,184,0.9)';
  ctx.fillRect(px + 18 * u, py + ph2 - 14 * u, (pw - 36 * u) * oNow, 3 * u);

  ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  const fade = Math.max(fadeOut, fadeIn);
  if (fade > 0) { ctx.fillStyle = `rgba(239,236,228,${fade.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
}

layout();
new ResizeObserver(layout).observe(hero);

let t0 = -1;
function frame(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const t = ((nowMs - t0) / 1000 + WARMUP) % LOOP; // rAF hands us ms: to seconds once, at the clock
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
