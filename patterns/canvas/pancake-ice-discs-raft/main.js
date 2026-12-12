/**
 * Pancake ice raft. A river reach in deep winter seen from above: greasy frazil slush
 * curdles into pancake-ice discs, the current bumps them together until the rims grind,
 * and the pack consolidates into rafted floes before break-up sinks it back to slush.
 * Every frame is a pure function of one clock, converted to seconds where it is made.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 15.0; // seconds for the full freeze, bump, raft and break-up cycle
const CURDLE_AT = 5.0; // second the slush curdles into discs
const RAFT_AT = 10.0; // second the discs slide together into rafts
const BREAKUP_AT = 14.2; // second the rafted pack sinks back to open slush
const DISCS = 46; // pancake discs in the reach
const FLECKS = 420;
const SPARKLE = 90;
const STREAKS = 26;
const FLOW = 42; // px/s drift of frazil and surface streaks
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const VW = 1280;
const VH = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const tempEl = document.querySelector('[data-temp]');
const stageEls = [...document.querySelectorAll('[data-stage]')];

let seed = 20261;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Frazil flecks drifting left with the surface flow.
const fleckX = new Float32Array(FLECKS);
const fleckY = new Float32Array(FLECKS);
const fleckSpd = new Float32Array(FLECKS);
const fleckSize = new Float32Array(FLECKS);
const fleckPh = new Float32Array(FLECKS);
const fleckA = new Float32Array(FLECKS);
for (let i = 0; i < FLECKS; i++) {
  fleckX[i] = rnd() * 1480 - 100;
  fleckY[i] = rnd() * VH;
  fleckSpd[i] = FLOW * (0.5 + rnd());
  fleckSize[i] = 1 + rnd() * 2.2;
  fleckPh[i] = rnd() * TAU;
  fleckA[i] = 0.22 + rnd() * 0.4;
}

// Greasy slush mats: soft pale patches that thicken before the discs curdle.
const MATS = 14;
const matX = new Float32Array(MATS);
const matY = new Float32Array(MATS);
const matR = new Float32Array(MATS);
for (let i = 0; i < MATS; i++) {
  matX[i] = 460 + rnd() * 760;
  matY[i] = 60 + rnd() * 600;
  matR[i] = 55 + rnd() * 85;
}

// Cold sparkle on the water.
const sparkX = new Float32Array(SPARKLE);
const sparkY = new Float32Array(SPARKLE);
const sparkPh = new Float32Array(SPARKLE);
const sparkA = new Float32Array(SPARKLE);
for (let i = 0; i < SPARKLE; i++) {
  sparkX[i] = rnd() * VW;
  sparkY[i] = rnd() * VH;
  sparkPh[i] = rnd() * TAU;
  sparkA[i] = 0.5 + rnd() * 0.5;
}

// Surface streaks: gentle sine lines scrolled leftward by the clock.
const streakY = new Float32Array(STREAKS);
const streakAmp = new Float32Array(STREAKS);
const streakPh = new Float32Array(STREAKS);
const streakSpd = new Float32Array(STREAKS);
const streakDark = new Uint8Array(STREAKS);
for (let i = 0; i < STREAKS; i++) {
  streakY[i] = 20 + (i / STREAKS) * 690 + rnd() * 18;
  streakAmp[i] = 8 + rnd() * 12;
  streakPh[i] = rnd() * TAU;
  streakSpd[i] = FLOW * (0.7 + rnd() * 0.6);
  streakDark[i] = rnd() < 0.38 ? 1 : 0;
}

// Pancake discs: loose drift anchors plus a raft slot in one of three clusters.
const TONES = ['#3c4c56', '#42555f', '#485b64', '#37474f', '#4d616b'];
const discs = [];
{
  let guard = 0;
  while (discs.length < DISCS && guard < 6000) {
    guard++;
    const r = 30 + rnd() * 32;
    const x = 470 + r + rnd() * (1215 - r - (470 + r));
    const y = 75 + r + rnd() * (645 - r - (75 + r));
    let ok = true;
    for (const d of discs) {
      const dx = d.ax - x;
      const dy = d.ay - y;
      const need = (d.r + r) * (guard > 3000 ? 0.3 : 0.56);
      if (dx * dx + dy * dy < need * need) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    discs.push({
      ax: x, ay: y, r,
      rot: (rnd() - 0.5) * 0.6,
      tone: (rnd() * TONES.length) | 0,
      p1: rnd() * TAU, p2: rnd() * TAU, p3: rnd() * TAU,
      fq: 0.9 + rnd() * 0.6,
      sx: 0, sy: 0,
    });
  }
  const centres = [[885, 255], [1025, 455], [795, 535]];
  const counts = [16, 15, DISCS - 31];
  const order = discs.map((d, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  let k = 0;
  for (let c = 0; c < 3; c++) {
    for (let n = 0; n < counts[c] && k < order.length; n++, k++) {
      const d = discs[order[k]];
      const rad = 12 + 20 * Math.sqrt(n);
      const ang = n * 2.39996 + c;
      d.sx = centres[c][0] + Math.cos(ang) * rad;
      d.sy = centres[c][1] + Math.sin(ang) * rad * 0.9;
    }
  }
  discs.sort((a, b) => a.ay - b.ay);
}
const N = discs.length;
const dX = new Float32Array(N);
const dY = new Float32Array(N);
const dG = new Float32Array(N);
const dA = new Float32Array(N);
const dRim = new Float32Array(N);
const dRa = new Float32Array(N);

// Soft blob sprite for slush mats and foam, drawn once to an offscreen canvas.
const blob = document.createElement('canvas');
blob.width = 128;
blob.height = 128;
{
  const b = blob.getContext('2d');
  const g = b.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(206, 220, 225, 0.9)');
  g.addColorStop(0.6, 'rgba(206, 220, 225, 0.34)');
  g.addColorStop(1, 'rgba(206, 220, 225, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, 128, 128);
}

let scale = 1;
let offX = 0;
let offY = 0;
let waterGrad = null;
let scrimGrad = null;
let vigGrad = null;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  scale = Math.max(w / VW, h / VH);
  offX = (w - VW * scale) / 2;
  offY = (h - VH * scale) / 2;
  waterGrad = ctx.createLinearGradient(0, 0, VW, VH);
  waterGrad.addColorStop(0, '#5a717c');
  waterGrad.addColorStop(1, '#2c3d46');
  scrimGrad = ctx.createLinearGradient(0, 0, 560, 0);
  scrimGrad.addColorStop(0, 'rgba(8, 14, 19, 0.85)');
  scrimGrad.addColorStop(1, 'rgba(8, 14, 19, 0)');
  vigGrad = ctx.createRadialGradient(640, 330, 200, 640, 330, 940);
  vigGrad.addColorStop(0, 'rgba(5, 9, 12, 0)');
  vigGrad.addColorStop(1, 'rgba(5, 9, 12, 0.45)');
}

let t0 = -1;
let lastDom = -1;
let lastStage = -2;

function render(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#2c3d46';
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, DPR * offX, DPR * offY);

  // Steel-grey water.
  ctx.fillStyle = waterGrad;
  ctx.fillRect(-200, -200, VW + 400, VH + 400);

  // Flow streaks.
  ctx.lineWidth = 1.5;
  for (let s = 0; s < STREAKS; s++) {
    const off = -((t * streakSpd[s]) % 560);
    ctx.strokeStyle = streakDark[s] ? 'rgba(10, 20, 26, 0.10)' : 'rgba(225, 238, 242, 0.07)';
    ctx.beginPath();
    let prevY = streakY[s] + streakAmp[s] * Math.sin((-200 + off) * 0.0042 + streakPh[s]);
    ctx.moveTo(-200, prevY);
    for (let x = 80; x <= 1480; x += 280) {
      const y = streakY[s] + streakAmp[s] * Math.sin((x + off) * 0.0042 + streakPh[s]);
      ctx.quadraticCurveTo(x - 140, (prevY + y) / 2, x, y);
      prevY = y;
    }
    ctx.stroke();
  }

  // Cold sparkle.
  ctx.fillStyle = '#eaf4f6';
  for (let i = 0; i < SPARKLE; i++) {
    const a = 0.5 * Math.max(0, Math.sin(t * 2.0 + sparkPh[i]));
    if (a > 0.04) {
      ctx.globalAlpha = a * sparkA[i];
      ctx.fillRect(sparkX[i], sparkY[i], 2, 2);
    }
  }
  ctx.globalAlpha = 1;

  // Frazil flecks streaming with the current.
  const fleckD = (0.2 + 0.8 * sstep(0, 1.8, t)) * (1 - 0.8 * sstep(BREAKUP_AT, LOOP, t));
  ctx.fillStyle = '#dfe9ec';
  for (let i = 0; i < FLECKS; i++) {
    const x = ((fleckX[i] - t * fleckSpd[i]) % 1480 + 1480) % 1480 - 100;
    const y = fleckY[i] + 9 * Math.sin(t * 0.5 + fleckPh[i]);
    ctx.globalAlpha = fleckD * fleckA[i];
    ctx.fillRect(x, y, fleckSize[i], fleckSize[i] * 0.8);
  }
  ctx.globalAlpha = 1;

  // Greasy slush mats, thickening early and fading as the discs curdle.
  const matFade = 1 - sstep(CURDLE_AT - 0.4, CURDLE_AT + 1.0, t);
  if (matFade > 0.02) {
    for (let i = 0; i < MATS; i++) {
      const grow = 0.25 + 0.75 * sstep(0.2, 3.8, t);
      const r = matR[i] * grow;
      ctx.globalAlpha = 0.36 * grow * matFade;
      ctx.drawImage(blob, matX[i] - r, matY[i] - r * 0.8, r * 2, r * 1.6);
    }
    ctx.globalAlpha = 1;
  }

  // Discs: birth, jostle and raft, all read off the clock.
  const bumpN = sstep(CURDLE_AT + 1.5, CURDLE_AT + 2.3, t) * (1 - sstep(RAFT_AT - 0.2, RAFT_AT + 0.6, t));
  const fade = 1 - sstep(BREAKUP_AT, BREAKUP_AT + 0.8, t);
  for (let i = 0; i < N; i++) {
    const d = discs[i];
    const b0 = CURDLE_AT + (i / N) * 1.2;
    const g0 = sstep(b0, b0 + 0.55, t);
    const g = g0 * (1 + 0.07 * Math.sin(Math.min(1, g0) * Math.PI));
    const ra = sstep(RAFT_AT + (i % 7) * 0.07, RAFT_AT + (i % 7) * 0.07 + 0.95, t);
    const wa = 1 - ra * 0.85;
    const wx = Math.sin(t * 0.33 + d.p1) * 10 * wa;
    const wy = Math.cos(t * 0.27 + d.p2) * 8 * wa;
    const bx = Math.sin(t * d.fq + d.p3) * 5.5 * bumpN;
    const by = Math.cos(t * d.fq * 0.8 + d.p1) * 3.4 * bumpN;
    dX[i] = d.ax + (d.sx - d.ax) * ra + wx + bx;
    dY[i] = d.ay + (d.sy - d.ay) * ra + wy + by;
    dG[i] = g * (1 - 0.25 * (1 - fade));
    dA[i] = g0 * fade;
    dRa[i] = ra;
    let rim = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.05 + d.p2)) * (0.35 + 0.65 * bumpN);
    if (ra > 0) rim = Math.max(rim, 0.55 + 0.35 * ra);
    dRim[i] = rim;
  }

  // Waterline shadows.
  ctx.fillStyle = 'rgba(6, 12, 16, 0.30)';
  for (let i = 0; i < N; i++) {
    if (dA[i] < 0.02) continue;
    const rx = discs[i].r * dG[i] + 2;
    ctx.beginPath();
    ctx.ellipse(dX[i] + 5, dY[i] + 7, rx, rx * 0.84 + 2, discs[i].rot, 0, TAU);
    ctx.fill();
  }

  // Bodies, sheens and grinding white rims.
  for (let i = 0; i < N; i++) {
    if (dA[i] < 0.02) continue;
    const d = discs[i];
    const rx = d.r * dG[i];
    const ry = rx * 0.84;
    if (rx < 3) continue;
    ctx.save();
    ctx.translate(dX[i], dY[i]);
    ctx.rotate(d.rot);
    ctx.globalAlpha = dA[i];
    ctx.fillStyle = TONES[d.tone];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(208, 226, 232, 0.13)';
    ctx.beginPath();
    ctx.ellipse(0, -ry * 0.08, rx * 0.66, ry * 0.6, 0, 0, TAU);
    ctx.fill();
    if (rx > 6) {
      ctx.strokeStyle = '#ebf5f8';
      ctx.globalAlpha = dA[i] * dRim[i];
      ctx.lineWidth = Math.max(2, 4.5 * dG[i]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx - 2.4, ry - 2.4, 0, 0, TAU);
      ctx.stroke();
    }
    if (dRa[i] > 0.15 && rx > 9) {
      ctx.globalAlpha = dA[i] * dRa[i] * 0.75;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx - 4, ry - 4, 0, d.p1, d.p1 + 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx - 4, ry - 4, 0, d.p1 + 2.2, d.p1 + 2.75);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Readability scrim under the copy column, then vignette.
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(-200, -200, 800, VH + 400);
  ctx.fillStyle = vigGrad;
  ctx.fillRect(-200, -200, VW + 400, VH + 400);

  // Stage list, thermometer and the clock readout.
  if (nowMs - lastDom > 120) {
    lastDom = nowMs;
    const idx = t < CURDLE_AT + 0.2 ? 0 : t < RAFT_AT - 0.1 ? 1 : t < BREAKUP_AT - 0.2 ? 2 : -1;
    if (idx !== lastStage) {
      lastStage = idx;
      stageEls.forEach((el, i) => el.classList.toggle('active', i === idx));
    }
    clockEl.textContent = t.toFixed(1).padStart(4, '0') + ' s';
    tempEl.textContent = (-11.4 + 0.3 * Math.sin(t * 0.18)).toFixed(1) + ' °C';
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
