/**
 * Metronome weight & tempo slide. The brass slideweight climbs the rod on a wall-clock
 * schedule while the inverted pendulum's period lengthens live. The instantaneous tempo is
 * a pure function of the weight's height, and the swing phase is the time-integral of that
 * tempo (precomputed once into a table), so every still is a truthful moment: the readout,
 * the etched scale and the swing all agree with the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BPM_LOW = 184;   // beats per minute with the weight at the foot of the rod (presto)
const BPM_HIGH = 72;   // beats per minute with the weight at the top of the rod (adagio)
const CLIMB_AT = 0.2;  // seconds in when the weight starts to climb
const CLIMB_END = 9.0; // seconds in when the weight reaches the top
const HOLD_END = 12.5; // seconds in when the weight starts to glide back down
const LOOP = 15.5;     // seconds for the whole climb, hold and return
const P_FOOT = 0.07;   // weight position at the foot of the rod, 0..1
const P_TOP = 1.0;     // weight position at the top of the rod
const AMP_LOW = 0.42;  // swing amplitude in radians at the foot of the rod
const AMP_HIGH = 0.52; // swing amplitude at the top of the rod
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bpmEl = document.querySelector('[data-bpm]');
const markEl = document.querySelector('[data-mark]');
const periodEl = document.querySelector('[data-period]');
const posEl = document.querySelector('[data-pos]');
const beatEl = document.querySelector('[data-beat]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const bpmOf = (p) => BPM_LOW + (BPM_HIGH - BPM_LOW) * p;
const smooth = (u) => u * u * (3 - 2 * u);

// Height of the weight on the rod at wall-clock time t (seconds).
function weightPos(t) {
  if (t < CLIMB_AT) return P_FOOT;
  if (t < CLIMB_END) return P_FOOT + (P_TOP - P_FOOT) * smooth((t - CLIMB_AT) / (CLIMB_END - CLIMB_AT));
  if (t < HOLD_END) return P_TOP;
  if (t < LOOP) return P_TOP - (P_TOP - P_FOOT) * smooth((t - HOLD_END) / (LOOP - HOLD_END));
  return P_FOOT;
}

// The standard range name for a tempo.
function tempoMark(bpm) {
  if (bpm >= 168) return 'Presto';
  if (bpm >= 120) return 'Allegro';
  if (bpm >= 108) return 'Moderato';
  if (bpm >= 76) return 'Andante';
  if (bpm >= 66) return 'Adagio';
  return 'Largo';
}

// Swing phase (in beat cycles) = the integral of the instantaneous tempo, sampled once so
// the phase stays exact under any frame rate and the loop wraps on a whole beat.
const PHASE_STEPS = 1024;
const phaseTable = new Float32Array(PHASE_STEPS + 1);
{
  let acc = 0;
  let prev = bpmOf(weightPos(0));
  for (let i = 1; i <= PHASE_STEPS; i++) {
    const t = (i / PHASE_STEPS) * LOOP;
    const bpm = bpmOf(weightPos(t));
    acc += ((prev + bpm) / 2 / 60) * (LOOP / PHASE_STEPS);
    phaseTable[i] = acc;
    prev = bpm;
  }
  const snapped = Math.round(acc);
  for (let i = 0; i <= PHASE_STEPS; i++) phaseTable[i] *= snapped / acc;
}
function phaseAt(t) {
  const x = (Math.max(0, Math.min(LOOP, t)) / LOOP) * PHASE_STEPS;
  const i = Math.min(PHASE_STEPS - 1, Math.floor(x));
  return phaseTable[i] + (phaseTable[i + 1] - phaseTable[i]) * (x - i);
}

// --- Stage geometry and cached paint ----------------------------------------------------------
const M = {};
let bgGrad, glowGrad, floorGrad, woodGrad, faceGrad, brassGrad, shadowGrad;

function layout() {
  const width = Math.max(1, hero.clientWidth);
  const height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const narrow = width < 900;
  M.width = width;
  M.height = height;
  M.cx = width * (narrow ? 0.5 : 0.675);
  M.u = Math.min(height * 0.84, width * 0.55) / 600;
  M.baseY = height * 0.94;
  M.pivotY = M.baseY - 100 * M.u;
  M.rodLen = 520 * M.u;
  M.wMin = 60 * M.u;
  M.wMax = 470 * M.u;
  M.bodyBottom = M.baseY - 42 * M.u;
  M.bodyTop = M.bodyBottom - 470 * M.u;
  M.baseW = 330 * M.u;
  M.topW = 128 * M.u;

  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#1a1209');
  bgGrad.addColorStop(0.62, '#211708');
  bgGrad.addColorStop(1, '#120c06');
  glowGrad = ctx.createRadialGradient(M.cx, height * 0.4, 0, M.cx, height * 0.4, height * 0.95);
  glowGrad.addColorStop(0, 'rgba(226, 172, 96, 0.22)');
  glowGrad.addColorStop(0.55, 'rgba(226, 172, 96, 0.07)');
  glowGrad.addColorStop(1, 'rgba(226, 172, 96, 0)');
  floorGrad = ctx.createLinearGradient(0, M.baseY - 30 * M.u, 0, height);
  floorGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  floorGrad.addColorStop(1, 'rgba(5, 3, 1, 0.85)');
  woodGrad = ctx.createLinearGradient(0, M.bodyTop, 0, M.bodyBottom);
  woodGrad.addColorStop(0, '#271a0e');
  woodGrad.addColorStop(0.5, '#1d1209');
  woodGrad.addColorStop(1, '#150d07');
  faceGrad = ctx.createLinearGradient(M.cx - M.baseW / 2, 0, M.cx + M.baseW / 2, 0);
  faceGrad.addColorStop(0, 'rgba(238, 190, 118, 0.16)');
  faceGrad.addColorStop(0.42, 'rgba(238, 190, 118, 0.03)');
  faceGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.12)');
  faceGrad.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  brassGrad = ctx.createLinearGradient(-30 * M.u, 0, 30 * M.u, 0);
  brassGrad.addColorStop(0, '#f3dc9e');
  brassGrad.addColorStop(0.35, '#d8ad5e');
  brassGrad.addColorStop(0.7, '#9d7431');
  brassGrad.addColorStop(1, '#7a571f');
  shadowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, M.baseW * 0.72);
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  // Wood grain: gentle vertical waves, kept inside the tapering face.
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  M.grain = [];
  for (let i = 0; i < 13; i++) {
    const pts = [];
    const off = (rand() - 0.5) * M.baseW * 0.86;
    const amp = 4 + rand() * 10;
    const k = 0.006 + rand() * 0.008;
    const ph = rand() * TAU;
    for (let s = 0; s <= 6; s++) {
      const y = M.bodyTop + ((M.bodyBottom - M.bodyTop) * s) / 6;
      const half = M.baseW / 2 + ((M.topW - M.baseW) / 2) * ((M.bodyBottom - y) / (M.bodyBottom - M.bodyTop));
      const x = M.cx + off + Math.sin(y * k + ph) * amp;
      pts.push(Math.max(M.cx - half * 0.9, Math.min(M.cx + half * 0.9, x)), y);
    }
    M.grain.push({ pts, alpha: 0.05 + rand() * 0.06, w: 1 + rand() * 1.6 });
  }
}

// --- One frame, a pure function of the clock --------------------------------------------------
function draw(t) {
  const p = weightPos(t);
  const bpm = bpmOf(p);
  const phi = phaseAt(t);
  const amp = AMP_LOW + (AMP_HIGH - AMP_LOW) * p;
  const swing = Math.sin(TAU * phi);
  const ang = amp * swing;
  const pulse = swing * swing; // peaks at each end of the swing: one flash per pass
  const { u, cx, baseY, pivotY, bodyTop, bodyBottom, baseW, topW, width, height } = M;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, baseY - 30 * u, width, height - baseY + 30 * u);

  // Floor shadow under the plinth.
  ctx.save();
  ctx.translate(cx, baseY + 6 * u);
  ctx.scale(1, (16 * u) / (baseW * 0.72));
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(-baseW * 0.72, -baseW * 0.72, baseW * 1.44, baseW * 1.44);
  ctx.restore();

  // Plinth: two walnut slabs with a brass inlay.
  ctx.beginPath();
  ctx.roundRect(cx - baseW * 0.57, baseY - 24 * u, baseW * 1.14, 24 * u, 4 * u);
  ctx.fillStyle = '#150d07';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - baseW * 0.525, baseY - 42 * u, baseW * 1.05, 19 * u, 4 * u);
  ctx.fillStyle = '#1d1209';
  ctx.fill();
  ctx.fillStyle = 'rgba(233, 200, 126, 0.5)';
  ctx.fillRect(cx - baseW * 0.525, baseY - 42 * u, baseW * 1.05, 1.4 * u);

  // Ebony case: tapered face, wavy grain, warm light from the left.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx - baseW / 2, bodyBottom);
    ctx.lineTo(cx - topW / 2, bodyTop);
    ctx.lineTo(cx + topW / 2, bodyTop);
    ctx.lineTo(cx + baseW / 2, bodyBottom);
    ctx.closePath();
  };
  bodyPath();
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  for (const g of M.grain) {
    ctx.beginPath();
    ctx.moveTo(g.pts[0], g.pts[1]);
    for (let s = 1; s <= 6; s++) ctx.lineTo(g.pts[s * 2], g.pts[s * 2 + 1]);
    ctx.strokeStyle = `rgba(206, 160, 98, ${g.alpha})`;
    ctx.lineWidth = g.w * u;
    ctx.stroke();
  }
  ctx.fillStyle = faceGrad;
  ctx.fillRect(cx - baseW / 2, bodyTop, baseW, bodyBottom - bodyTop);
  ctx.strokeStyle = 'rgba(233, 200, 126, 0.16)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.4, bodyBottom - 14 * u);
  ctx.lineTo(cx - topW * 0.4, bodyTop + 14 * u);
  ctx.moveTo(cx + baseW * 0.4, bodyBottom - 14 * u);
  ctx.lineTo(cx + topW * 0.4, bodyTop + 14 * u);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(216, 173, 94, 0.5)';
  ctx.lineWidth = 2 * u;
  bodyPath();
  ctx.stroke();

  // Cap and the brass rail on it.
  ctx.beginPath();
  ctx.moveTo(cx - topW / 2 - 2 * u, bodyTop);
  ctx.lineTo(cx - topW * 0.34, bodyTop - 14 * u);
  ctx.lineTo(cx + topW * 0.34, bodyTop - 14 * u);
  ctx.lineTo(cx + topW / 2 + 2 * u, bodyTop);
  ctx.closePath();
  ctx.fillStyle = '#191009';
  ctx.fill();
  ctx.fillStyle = 'rgba(233, 200, 126, 0.6)';
  ctx.fillRect(cx - topW * 0.34, bodyTop - 14 * u, topW * 0.68, 1.6 * u);

  // Maker's plate on the lower face.
  const plateY = bodyBottom - 20 * u;
  ctx.beginPath();
  ctx.roundRect(cx - 62 * u, plateY - 9 * u, 124 * u, 18 * u, 3 * u);
  ctx.fillStyle = '#c89b52';
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 45, 15, 0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#3a2708';
  ctx.font = `600 ${Math.round(8.5 * u)}px 'Inter Var', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HAUSMANN & SÖHNE', cx, plateY + 0.5 * u);

  // The inverted pendulum: rod, etched scale, counterweight and the slideweight.
  ctx.save();
  ctx.translate(cx, pivotY);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.roundRect(-7 * u, 6 * u, 14 * u, 12 * u, 5 * u);
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 16 * u, 12 * u, 0, TAU);
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 38, 10, 0.8)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-2.6 * u, -M.rodLen, 5.2 * u, M.rodLen + 8 * u, 2.4 * u);
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 36, 8, 0.85)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  for (let k = 0; k <= 20; k++) {
    const y = -(M.wMin + (k / 20) * (M.wMax - M.wMin));
    const len = (k % 5 === 0 ? 8 : 4.5) * u;
    ctx.moveTo(-len, y);
    ctx.lineTo(len, y);
  }
  ctx.stroke();

  const wy = -(M.wMin + p * (M.wMax - M.wMin));
  const wTw = 22 * u;
  const wBw = 29 * u;
  const wH = 48 * u;
  ctx.beginPath();
  ctx.moveTo(-wTw, wy - wH / 2);
  ctx.lineTo(wTw, wy - wH / 2);
  ctx.lineTo(wBw, wy + wH / 2);
  ctx.lineTo(-wBw, wy + wH / 2);
  ctx.closePath();
  ctx.fillStyle = brassGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 36, 8, 0.9)';
  ctx.lineWidth = 1.4 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(58, 36, 8, 0.55)';
  ctx.fillRect(-wBw + 3 * u, wy + wH / 2 - 10 * u, 2 * (wBw - 3 * u), 3 * u);
  ctx.beginPath();
  ctx.arc(0, wy, 5 * u, 0, TAU);
  ctx.fillStyle = '#8a6423';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 28, 6, 0.9)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3.4 * u, wy);
  ctx.lineTo(3.4 * u, wy);
  ctx.stroke();
  ctx.restore();

  // Pivot hub over the rod's foot.
  ctx.beginPath();
  ctx.arc(cx, pivotY, 19 * u, 0, TAU);
  ctx.fillStyle = '#caa15c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 36, 8, 0.9)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, pivotY, 7 * u, 0, TAU);
  ctx.fillStyle = '#5e421a';
  ctx.fill();

  // The readouts, all derived from the same clock as the drawing.
  bpmEl.textContent = String(Math.round(bpm));
  markEl.textContent = tempoMark(bpm);
  periodEl.textContent = (60 / bpm).toFixed(2) + ' s';
  posEl.textContent = Math.round(p * 100) + '\u00a0%';
  beatEl.style.opacity = (0.25 + 0.75 * pulse).toFixed(3);
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(nowMs) {
  const t = (nowMs / 1000) % LOOP; // the clock: a frame callback hands us milliseconds
  draw(t);
  requestAnimationFrame(frame);
}

draw(0); // one frame on the wall before the loop starts
document.fonts.ready.then(() => requestAnimationFrame(frame));
