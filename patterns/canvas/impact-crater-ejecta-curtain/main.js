/**
 * Impact crater. A click brings the bolide down on a dusk desert plain: a white flash,
 * shock rings racing out along the ground, an arcing ejecta curtain of ballistic streaks,
 * then a rimmed crater with a central peak cooling under drifting ochre dust. Every frame
 * is a pure function of the time since the strike, so the pass can be captured at any
 * moment and re-struck cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CURTAIN_N = 680;     // streaks in the ejecta curtain
const GRAV = 1.15;         // gravity, screen-heights per second squared
const JET_V = 0.92;        // curtain launch speed, screen-heights per second
const SPREAD = 55;         // curtain cone half-angle, degrees
const FLASH_HOLD = 1.15;   // seconds the white flash takes to decay
const HOT_HOLD = 1.5;      // seconds the white-hot impact glow stays bright
const HOT_FADE = 1.2;      // seconds the white-hot glow takes to fade afterwards
const FIREBALL_HOLD = 1.6; // seconds the fireball stays alight
const CRATER_T0 = 0.55;    // seconds before the crater starts growing
const CRATER_GROW = 1.9;   // seconds the crater takes to reach full size
const RING_SPEEDS = [0.62, 0.46, 0.34]; // shock ring speeds, share of width per second
const DUST_T0 = 0.7;       // seconds before the ochre dust veil builds
const RESTRIKE_AFTER = 5.5; // seconds after a strike before the plain can be hit again
const CRATER_SHARE = 0.2;  // final crater radius, share of the smaller viewport side
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

const STREAKS = ['#ffd796', '#ffc27d', '#d9ad74', '#c49a62', '#a97f4e'];

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hudEl = document.querySelector('[data-hud]');
const hintEl = document.querySelector('.hint');

let W = 1;
let H = 1;
let DPR = 1;
let ix = 0;
let iy = 0;
let horizonY = 0;
let CR = 0;
let bgSprite = null;
let glowSprite = null;
let coreSprite = null;
let hotSprite = null;
let craterSprite = null;
let raysSprite = null;
let puffSprite = null;
let dustGrad = null;
let angA = null;
let spdA = null;
let t0A = null;
let shdA = null;
let palTmp = null;
let struck = false;
let strikeAt = 0;
let lastHud = '';

function radialSprite(size, stops) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return cv;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ix = W * 0.5;
  iy = H * 0.6;
  horizonY = H * 0.36;
  CR = Math.min(W, H) * CRATER_SHARE;
  buildBackdrop();
  glowSprite = radialSprite(256, [
    [0, 'rgba(255,248,232,0.9)'],
    [0.35, 'rgba(255,170,80,0.5)'],
    [1, 'rgba(255,140,60,0)'],
  ]);
  coreSprite = radialSprite(128, [
    [0, '#fffdf6'],
    [0.4, '#ffcf8a'],
    [0.75, '#e2601f'],
    [1, 'rgba(226,96,31,0)'],
  ]);
  hotSprite = radialSprite(256, [
    [0, 'rgba(255,252,244,0.98)'],
    [0.3, 'rgba(255,238,208,0.6)'],
    [0.62, 'rgba(255,190,110,0.22)'],
    [1, 'rgba(255,170,90,0)'],
  ]);
  puffSprite = radialSprite(256, [
    [0, 'rgba(150,108,66,0.6)'],
    [0.6, 'rgba(140,100,62,0.28)'],
    [1, 'rgba(130,95,58,0)'],
  ]);
  buildCrater();
  buildRays();
  dustGrad = ctx.createLinearGradient(0, H * 0.08, 0, H * 0.78);
  dustGrad.addColorStop(0, 'rgba(201,138,74,0)');
  dustGrad.addColorStop(0.75, 'rgba(201,138,74,0.85)');
  dustGrad.addColorStop(1, 'rgba(160,110,60,0.4)');
  buildCurtain();
}

function buildBackdrop() {
  let seed = 77;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  bgSprite = document.createElement('canvas');
  bgSprite.width = W;
  bgSprite.height = H;
  const g = bgSprite.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#131020');
  sky.addColorStop(0.5, '#2b1b2c');
  sky.addColorStop(1, '#6e3f26');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizonY);
  for (let i = 0; i < 140; i++) {
    g.globalAlpha = 0.25 + rnd() * 0.6;
    g.fillStyle = '#e8e4f0';
    g.fillRect(rnd() * W, rnd() * horizonY * 0.85, 0.8 + rnd() * 1.4, 0.8 + rnd() * 1.4);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const mw = W * (0.1 + rnd() * 0.1);
    const mh = H * (0.05 + rnd() * 0.06);
    const mx = W * (0.06 + i * 0.24 + rnd() * 0.08);
    g.beginPath();
    g.moveTo(mx, horizonY);
    g.lineTo(mx + mw * 0.18, horizonY - mh);
    g.lineTo(mx + mw * 0.72, horizonY - mh * (0.8 + rnd() * 0.3));
    g.lineTo(mx + mw, horizonY);
    g.closePath();
    g.fillStyle = '#241a26';
    g.fill();
    g.strokeStyle = 'rgba(210,150,100,0.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(mx + mw * 0.18, horizonY - mh);
    g.lineTo(mx + mw * 0.72, horizonY - mh * (0.8 + rnd() * 0.3));
    g.stroke();
  }
  const ground = g.createLinearGradient(0, horizonY, 0, H);
  ground.addColorStop(0, '#7a5535');
  ground.addColorStop(0.4, '#5a4028');
  ground.addColorStop(1, '#2c2015');
  g.fillStyle = ground;
  g.fillRect(0, horizonY, W, H - horizonY);
  g.fillStyle = 'rgba(255,196,130,0.5)';
  g.fillRect(0, horizonY - 1.5, W, 2);
  g.strokeStyle = 'rgba(24,14,8,0.16)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const y = horizonY + 8 + rnd() * (H - horizonY - 12);
    g.moveTo(0, y);
    g.lineTo(W, y + (rnd() - 0.5) * 6);
  }
  g.stroke();
  for (let i = 0; i < 600; i++) {
    const light = rnd() < 0.4;
    g.globalAlpha = 0.05 + rnd() * 0.11;
    g.fillStyle = light ? '#e0b070' : '#1c110a';
    const sx = rnd() * W;
    const sy = horizonY + 6 + rnd() * (H - horizonY - 8);
    g.fillRect(sx, sy, 1 + rnd() * 2, 1 + rnd() * 1.6);
  }
  g.globalAlpha = 1;
}

function buildCrater() {
  const S = Math.ceil(CR * 3);
  craterSprite = document.createElement('canvas');
  craterSprite.width = S;
  craterSprite.height = S;
  const g = craterSprite.getContext('2d');
  const cxx = S / 2;
  const cyy = S / 2;
  const rx = CR;
  const ry = CR * 0.3;
  g.fillStyle = '#b78a56';
  g.beginPath();
  g.ellipse(cxx, cyy, rx * 1.06, ry * 1.06, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(60,40,24,0.35)';
  g.beginPath();
  g.ellipse(cxx, cyy, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
  g.fill();
  const pit = g.createRadialGradient(cxx, cyy, 0, cxx, cyy, rx * 0.72);
  pit.addColorStop(0, '#160d07');
  pit.addColorStop(0.7, '#3a2517');
  pit.addColorStop(1, 'rgba(74,51,34,0)');
  g.fillStyle = pit;
  g.beginPath();
  g.ellipse(cxx, cyy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8a6442';
  g.beginPath();
  g.ellipse(cxx, cyy - ry * 0.1, rx * 0.16, ry * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#a8825a';
  g.beginPath();
  g.ellipse(cxx, cyy - ry * 0.22, rx * 0.1, ry * 0.24, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(232,196,140,0.8)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(cxx, cyy, rx * 1.06, ry * 1.06, 0, Math.PI * 0.12, Math.PI * 0.88);
  g.stroke();
}

function buildRays() {
  let seed = 91;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const S = Math.ceil(CR * 5.6);
  raysSprite = document.createElement('canvas');
  raysSprite.width = S;
  raysSprite.height = S;
  const g = raysSprite.getContext('2d');
  const cxx = S / 2;
  const cyy = S / 2;
  g.strokeStyle = 'rgba(138,106,72,0.15)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(cxx, cyy, CR * 1.5, CR * 0.45, 0, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const r0 = CR * 1.15;
    const r1 = CR * (1.6 + rnd() * 1.2);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    g.strokeStyle = 'rgba(138,106,72,0.1)';
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(cxx + ca * r0, cyy + sa * r0 * 0.3);
    g.lineTo(cxx + ca * r1, cyy + sa * r1 * 0.3);
    g.stroke();
    g.strokeStyle = 'rgba(138,106,72,0.3)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cxx + ca * r0, cyy + sa * r0 * 0.3);
    g.lineTo(cxx + ca * r1, cyy + sa * r1 * 0.3);
    g.stroke();
  }
}

function buildCurtain() {
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const spread = (SPREAD * Math.PI) / 180;
  angA = new Float32Array(CURTAIN_N);
  spdA = new Float32Array(CURTAIN_N);
  t0A = new Float32Array(CURTAIN_N);
  shdA = new Float32Array(CURTAIN_N);
  for (let i = 0; i < CURTAIN_N; i++) {
    angA[i] = (rnd() + rnd() - 1) * spread;
    spdA[i] = 0.5 + rnd() * 0.75;
    t0A[i] = rnd() * 0.45;
    shdA[i] = rnd();
  }
  palTmp = new Uint8Array(CURTAIN_N);
}

function render(now) {
  const t = struck ? Math.max(0, now - strikeAt) : -1;
  ctx.globalAlpha = 1;
  ctx.drawImage(bgSprite, 0, 0);

  // Ochre haze building over the dusk sky.
  const dustA = t < 0 ? 0 : smooth01((t - 1.0) / 2.2) * 0.34;
  if (dustA > 0.003) {
    ctx.globalAlpha = dustA;
    ctx.fillStyle = dustGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // Shock rings racing out along the plain.
  if (t >= 0) {
    ctx.lineWidth = 2.5;
    for (let r = 0; r < 3; r++) {
      const tau = t - (0.18 + r * 0.3);
      if (tau <= 0 || tau > 2.6) continue;
      const rad = tau * RING_SPEEDS[r] * W;
      const a = (1 - tau / 2.6) * 0.5;
      ctx.strokeStyle =
        'rgba(222,186,134,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(ix, iy, rad, rad * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Ejecta rays, then the crater with its rim and central peak.
  if (t >= 0) {
    const cA = smooth01((t - CRATER_T0) / CRATER_GROW);
    if (cA > 0.01) {
      const rayA = smooth01((t - 1.1) / 1.2) * 0.8;
      if (rayA > 0.01) {
        ctx.globalAlpha = rayA;
        ctx.drawImage(raysSprite, ix - raysSprite.width / 2, iy - raysSprite.height / 2);
        ctx.globalAlpha = 1;
      }
      const scale = 0.25 + 0.75 * cA;
      const cw = craterSprite.width * scale;
      ctx.globalAlpha = Math.min(1, cA * 1.7);
      ctx.drawImage(craterSprite, ix - cw / 2, iy - cw / 2, cw, cw);
      ctx.globalAlpha = 1;
    }
  }

  // Ejecta curtain: ballistic streaks batched into five colour passes.
  if (t >= 0) {
    const heat = clamp01(1 - (t - 0.5) / 1.3);
    for (let i = 0; i < CURTAIN_N; i++) {
      palTmp[i] = heat > 0.55 ? (shdA[i] < 0.5 ? 0 : 1) : shdA[i] < 0.34 ? 2 : shdA[i] < 0.67 ? 3 : 4;
    }
    for (let pass = 0; pass < STREAKS.length; pass++) {
      ctx.beginPath();
      let any = false;
      for (let i = 0; i < CURTAIN_N; i++) {
        if (palTmp[i] !== pass) continue;
        const tau = t - t0A[i];
        if (tau <= 0) continue;
        const sa = angA[i];
        const sp = spdA[i];
        const vx = Math.sin(sa) * sp * JET_V * H;
        const vy = -Math.cos(sa) * sp * JET_V * H;
        const x = ix + vx * tau;
        const y = iy + vy * tau + 0.5 * GRAV * H * tau * tau;
        if (y > iy + CR * 0.4) continue;
        const flight = (2 * Math.cos(sa) * sp * JET_V) / GRAV;
        if (tau / flight >= 1) continue;
        ctx.moveTo(x, y);
        ctx.lineTo(x - vx * 0.035, y - (vy + GRAV * H * tau) * 0.035);
        any = true;
      }
      if (any) {
        ctx.strokeStyle = STREAKS[pass];
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Fireball.
  if (t >= 0 && t < FIREBALL_HOLD) {
    const grow = clamp01(t / 0.45);
    const rad = H * (0.055 + 0.15 * grow);
    const a = 1 - smooth01((t - 0.7) / 0.9);
    const rise = t * 18;
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite, ix - rad * 1.6, iy - rad * 1.6 - rise, rad * 3.2, rad * 3.2);
    ctx.drawImage(coreSprite, ix - rad, iy - rad - rise, rad * 2, rad * 2);
    ctx.globalAlpha = 1;
  }

  // White-hot glow at the point of impact, lingering on after the flash.
  if (t >= 0) {
    const hot = smooth01(t / 0.2) * (1 - smooth01((t - HOT_HOLD) / HOT_FADE));
    if (hot > 0.01) {
      const hr = H * (0.11 + 0.04 * smooth01(t / 0.7));
      ctx.globalAlpha = hot * 0.9;
      ctx.drawImage(hotSprite, ix - hr, iy - hr, hr * 2, hr * 2);
      ctx.globalAlpha = 1;
    }
  }

  // Drifting dust puffs.
  if (t >= DUST_T0) {
    for (let i = 0; i < 3; i++) {
      const a = smooth01((t - DUST_T0) / 1.2) * (0.3 - i * 0.06);
      if (a <= 0.004) continue;
      const sc = (0.6 + 0.5 * smooth01((t - DUST_T0) / 2.2)) * (1 + i * 0.18);
      const px = ix + (i - 1) * W * 0.18 + Math.sin(t * 0.5 + i * 2.1) * W * 0.02;
      const py = iy - H * 0.16 + Math.cos(t * 0.4 + i) * 10;
      const s2 = H * 1.1 * sc;
      ctx.globalAlpha = a;
      ctx.drawImage(puffSprite, px - s2 / 2, py - s2 / 2, s2, s2);
    }
    ctx.globalAlpha = 1;
  }

  // The flash itself, held long enough that a capture always lands inside it.
  if (t >= 0 && t < FLASH_HOLD) {
    const fl = Math.pow(1 - t / FLASH_HOLD, 1.7);
    ctx.globalAlpha = fl * 0.95;
    ctx.fillStyle = '#fff3dd';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // Targeting reticle while the plain is still intact.
  if (t < 0) {
    const pulse = 0.22 + 0.12 * Math.sin(now * 2.2);
    ctx.strokeStyle = 'rgba(255,217,168,' + pulse.toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    const r1 = H * 0.062;
    const r2 = H * 0.098;
    ctx.beginPath();
    ctx.arc(ix, iy, r1, 0, Math.PI * 2);
    ctx.moveTo(ix + r2, iy);
    ctx.arc(ix, iy, r2, 0, Math.PI * 2);
    for (let q = 0; q < 4; q++) {
      const a2 = (q * Math.PI) / 2;
      ctx.moveTo(ix + Math.cos(a2) * r2 * 1.12, iy + Math.sin(a2) * r2 * 1.12);
      ctx.lineTo(ix + Math.cos(a2) * r2 * 1.38, iy + Math.sin(a2) * r2 * 1.38);
    }
    ctx.stroke();
  }

  updateHud(t);
}

function updateHud(t) {
  let txt;
  if (t < 0) txt = 'awaiting impact — click the plain';
  else if (t < 0.5) txt = 't+' + t.toFixed(1) + 's · air flash';
  else if (t < 1.2) txt = 't+' + t.toFixed(1) + 's · fireball · curtain rising';
  else if (t < 2.3) txt = 't+' + t.toFixed(1) + 's · curtain hanging · rim lifting';
  else if (t < 3.6) txt = 't+' + t.toFixed(1) + 's · dust settling · peak up';
  else txt = 'cold crater · Ø 300 m · peak exposed';
  if (txt !== lastHud) {
    hudEl.textContent = txt;
    lastHud = txt;
  }
}

stage.addEventListener('pointerdown', () => {
  const now = performance.now() / 1000;
  if (!struck || now - strikeAt > RESTRIKE_AFTER) {
    struck = true;
    strikeAt = now;
    hintEl.style.display = 'none';
  }
});

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
