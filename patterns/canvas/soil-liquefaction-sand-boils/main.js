/**
 * Soil liquefaction. A nine-second loop: the ground shakes, four sand boils spit water and
 * pulse grey slurry while the brick facades tilt on their flowing foundations, then the
 * lot sets — cracks, pools and a failing window light cast into the settled scene. Every
 * frame is a pure function of the loop clock; buildings are prerendered sprites.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.2;        // seconds in one quake-to-settled cycle
const SHAKE_AMP = 13;    // px of shake at unit scale
const SHAKE_IN = 0.35;   // seconds when the shaking starts
const SHAKE_PEAK = 0.9;  // seconds to full shake
const SHAKE_END = 3.3;   // seconds when the shaking stops
const BOIL_START = 0.4;  // seconds before the first sand boil erupts
const TILT_START = 0.9;  // seconds before the first facade starts tilting
const SET_T = 5.2;       // seconds when the ground has fully set
const SPOUT_H = 0.15;    // spout height as a share of viewport height
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const tiltEl = document.querySelector('[data-tilt]');

let W = 1;
let H = 1;
let DPR = 1;
let unit = 1;
let yG = 0;
let skyGrad = null;
let groundGrad = null;
let buildings = [];
let sites = [];
let cracks = [];
let lastPhase = '';
let lastTilt = '';

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.25, Math.min(W / 1280, H / 720)));
  yG = H * 0.66;
  buildScene();
}

function buildScene() {
  let seed = 707;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };

  skyGrad = ctx.createLinearGradient(0, 0, 0, yG);
  skyGrad.addColorStop(0, '#dedbd4');
  skyGrad.addColorStop(1, '#c9c5bc');
  groundGrad = ctx.createLinearGradient(0, yG - 20, 0, H);
  groundGrad.addColorStop(0, '#aca79e');
  groundGrad.addColorStop(1, '#8e897f');

  // Brick facades: prerendered sprites with coursing, windows, cornice, plinth, door.
  const defs = [
    { x: 0.43, w: 150, h: 190, wall: '#9a4a32', tilt: -5.5, sink: 12 },
    { x: 0.585, w: 165, h: 240, wall: '#8a3f2c', tilt: 6.5, sink: 17 },
    { x: 0.73, w: 158, h: 285, wall: '#a8543a', tilt: -7.5, sink: 22 },
    { x: 0.875, w: 146, h: 220, wall: '#7d3a2a', tilt: 8.8, sink: 27 },
  ];
  buildings = defs.map((d, i) => {
    const pad = 24;
    const bw = Math.round(d.w * unit);
    const bh = Math.round(d.h * unit);
    const cv = document.createElement('canvas');
    cv.width = bw + pad * 2;
    cv.height = bh + pad * 2;
    const g = cv.getContext('2d');
    g.fillStyle = d.wall;
    g.fillRect(pad, pad, bw, bh);
    g.strokeStyle = 'rgba(40,16,8,0.22)';
    g.lineWidth = 1;
    g.beginPath();
    let row = 0;
    for (let y = pad + 12; y < pad + bh; y += 12) {
      g.moveTo(pad, y + 0.5);
      g.lineTo(pad + bw, y + 0.5);
      row++;
    }
    g.stroke();
    g.beginPath();
    row = 0;
    for (let y = pad + 12; y < pad + bh; y += 12, row++) {
      for (let x = pad + (row % 2 ? 14 : 27); x < pad + bw; x += 28) {
        g.moveTo(x + 0.5, y - 12);
        g.lineTo(x + 0.5, y);
      }
    }
    g.stroke();
    const winW = Math.round(22 * unit);
    const winH = Math.round(30 * unit);
    const cols = Math.max(2, Math.floor((bw - 24) / (44 * unit)));
    const rows = Math.max(2, Math.floor((bh - 64 * unit) / (50 * unit)));
    const stepX = (bw - 24 * unit) / cols;
    const stepY = (bh - 64 * unit) / rows;
    let dw = null;
    for (let r2 = 0; r2 < rows; r2++) {
      for (let c = 0; c < cols; c++) {
        const wx = pad + 12 * unit + c * stepX + (stepX - winW) / 2;
        const wy = pad + 22 * unit + r2 * stepY;
        const lit = (c + r2 * 2 + Math.floor(rnd() * 5)) % 7 === 3;
        g.fillStyle = lit ? '#d9b06c' : '#322a26';
        g.fillRect(wx, wy, winW, winH);
        g.strokeStyle = 'rgba(30,12,8,0.5)';
        g.strokeRect(wx + 0.5, wy + 0.5, winW, winH);
        if (c === 1 && r2 === rows - 1 && lit) {
          dw = { x: wx - pad - bw / 2, y: wy - pad - bh, w: winW, h: winH };
        }
      }
    }
    if (!dw) dw = { x: -bw * 0.2, y: -bh * 0.5, w: winW, h: winH };
    g.fillStyle = 'rgba(40,18,10,0.35)';
    g.fillRect(pad, pad, bw, Math.round(10 * unit));
    g.fillStyle = '#847e72';
    g.fillRect(pad, pad + bh - Math.round(12 * unit), bw, Math.round(12 * unit));
    g.fillStyle = '#3a2e26';
    g.fillRect(pad + bw / 2 - Math.round(16 * unit), pad + bh - Math.round(52 * unit), Math.round(32 * unit), Math.round(40 * unit));
    return {
      bx: d.x * W,
      bw,
      bh,
      spr: cv,
      dw,
      tiltDeg: d.tilt,
      sink: d.sink * unit,
      t0b: TILT_START + i * 0.32,
      idx: i,
    };
  });

  // Sand boil sites on the forecourt, staggered in time.
  const shares = [0.415, 0.6, 0.775, 0.915];
  const depths = [0.1, 0.18, 0.26, 0.32];
  sites = shares.map((sh, i) => ({ x: sh * W, s: BOIL_START + i * 0.22, depth: depths[i] * H }));

  // Jagged cracks radiating across the paving.
  cracks = [];
  for (let i = 0; i < sites.length; i++) {
    const pts = [];
    let dx = 0;
    let dy = 6 * unit;
    const dir = i % 2 ? 1 : -1;
    for (let q = 0; q < 9; q++) {
      dx += dir * (22 + rnd() * 30) * unit;
      dy += (rnd() - 0.5) * 16 * unit;
      pts.push(dx, dy);
    }
    cracks.push(pts);
  }
}

const liq = (t) => smooth01((t - 0.7) / 0.9) * (1 - smooth01((t - 4.2) / 1.0));

function surfaceY(x, t) {
  return yG + liq(t) * (Math.sin(x * 0.018 + t * 2.2) * 6 * unit + Math.sin(x * 0.006 - t * 1.4) * 9 * unit);
}

function shakeEnv(t) {
  if (t < SHAKE_IN) return 0;
  if (t < SHAKE_PEAK) return smooth01((t - SHAKE_IN) / (SHAKE_PEAK - SHAKE_IN));
  if (t < SHAKE_END) return 1;
  return 1 - smooth01((t - SHAKE_END) / 0.55);
}

function draw(t) {
  const env = shakeEnv(t);
  const shx = env * (Math.sin(t * 41) * SHAKE_AMP * unit + Math.sin(t * 17.3) * SHAKE_AMP * unit * 0.5);
  const shy = env * (Math.sin(t * 37.7) * SHAKE_AMP * 0.6 * unit + Math.sin(t * 13.1) * 3 * unit);

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.ellipse(W * 0.3, H * 0.14, W * 0.16, H * 0.03, 0, 0, Math.PI * 2);
  ctx.ellipse(W * 0.72, H * 0.22, W * 0.2, H * 0.026, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(shx, shy);

  // The paving surface, waving while the ground is liquefied.
  ctx.beginPath();
  const GN = 36;
  for (let q = 0; q <= GN; q++) {
    const x = (q / GN) * (W + 60) - 30;
    const y = surfaceY(x, t);
    if (q === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 30, H + 4);
  ctx.lineTo(-30, H + 4);
  ctx.closePath();
  ctx.fillStyle = groundGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,56,48,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let q = 0; q <= GN; q++) {
    const x = (q / GN) * (W + 60) - 30;
    const y = surfaceY(x, t);
    if (q === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,56,48,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 44; x < W; x += 88 * unit) {
    const yTop = surfaceY(x, t) + 18 * unit;
    ctx.moveTo(x, yTop);
    ctx.lineTo(x, H);
  }
  ctx.moveTo(-10, yG + 52 * unit);
  ctx.lineTo(W + 10, yG + 52 * unit);
  ctx.stroke();

  // Cracks spreading across the paving as the lot fails.
  for (let i = 0; i < cracks.length; i++) {
    const reveal = clamp01((t - (1.1 + i * 0.85)) / 1.5);
    if (reveal <= 0.02) continue;
    const bx = sites[i].x;
    const by = surfaceY(bx, t) + sites[i].depth + 6 * unit;
    const pts = cracks[i];
    const segs = reveal * 9;
    ctx.strokeStyle = 'rgba(81,77,69,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    const full = Math.floor(segs);
    for (let q = 0; q < full; q++) ctx.lineTo(bx + pts[q * 2], by + pts[q * 2 + 1]);
    if (full < 9) {
      const fr = segs - full;
      const q = full;
      if (q < 9) {
        ctx.lineTo(bx + (pts[q * 2 - 2] || 0) * 0 + pts[q * 2] * fr + (q > 0 ? pts[q * 2 - 2] * (1 - fr) : 0), by + pts[q * 2 + 1] * fr + (q > 0 ? pts[q * 2 - 1] * (1 - fr) : 0));
      }
    }
    ctx.stroke();
  }

  // Facades: ground shadow, then the tilted, sinking sprite with its failing light.
  let tiltSum = 0;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const tiltP = smooth01((t - b.t0b) / 2.1);
    const tl = b.tiltDeg * tiltP;
    const sk = b.sink * tiltP;
    tiltSum += Math.abs(tl);
    const baseY = surfaceY(b.bx, t);
    ctx.fillStyle = 'rgba(45,40,32,0.16)';
    ctx.beginPath();
    ctx.ellipse(b.bx, baseY + 4, b.bw * 0.62, 8 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(b.bx + (b.tiltDeg < 0 ? -sk * 0.2 : sk * 0.2), baseY + sk);
    ctx.rotate(((tl + env * Math.sin(t * 31 + b.bx) * 0.8) * Math.PI) / 180);
    ctx.drawImage(b.spr, -b.bw / 2 - 24, -b.bh - 24);
    const lightsOut = smooth01((t - (5.4 + b.idx * 0.35)) / 0.7);
    if (lightsOut > 0.01) {
      ctx.fillStyle = 'rgba(38,30,26,' + lightsOut.toFixed(3) + ')';
      ctx.fillRect(b.dw.x, b.dw.y, b.dw.w, b.dw.h);
    }
    ctx.restore();
  }

  // Sand boils: mound, spreading slurry pool, pulsing water spout, droplets, then seep.
  for (let i = 0; i < sites.length; i++) {
    const st = sites[i];
    const bx = st.x;
    const by = surfaceY(bx, t) + st.depth;
    const grow = smooth01((t - st.s - 0.4) / 2.6);
    if (grow > 0.01) {
      const rx = (60 + i * 18) * unit * (0.25 + 0.75 * grow);
      const ry = rx * 0.22;
      ctx.fillStyle = 'rgba(104,100,92,0.78)';
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(167,176,174,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, -2.6, -0.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#5d584e';
    ctx.beginPath();
    ctx.ellipse(bx, by - 2, 24 * unit, 8 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a463e';
    ctx.beginPath();
    ctx.ellipse(bx, by - 4, 13 * unit, 5 * unit, 0, 0, Math.PI * 2);
    ctx.fill();

    const envB = smooth01((t - st.s - 0.15) / 0.35) * (1 - smooth01((t - 4.0) / 1.2));
    if (envB > 0.02) {
      const pulse = 0.55 + 0.45 * Math.sin((t - st.s) * 6.1);
      const hSp = SPOUT_H * H * envB * pulse;
      ctx.strokeStyle = 'rgba(174,191,192,0.55)';
      ctx.lineWidth = 3 * unit;
      ctx.beginPath();
      ctx.moveTo(bx, by - 8);
      ctx.quadraticCurveTo(bx + 4 * unit, by - 8 - hSp * 0.6, bx, by - 8 - hSp);
      ctx.stroke();
      ctx.fillStyle = '#b6c5c6';
      for (let d = 0; d < 36; d++) {
        const tau = ((t - st.s) + (d / 36) * 1.15) % 1.15;
        const prog = tau / 1.15;
        const dx2 = (((d * 7) % 13) - 6) * 2.2 * unit * tau;
        const dy2 = -hSp * 4 * prog * (1 - prog);
        ctx.globalAlpha = envB * (1 - prog * 0.55);
        ctx.fillRect(bx + dx2, by - 10 + dy2, 2.2 * unit, 2.2 * unit);
      }
      ctx.globalAlpha = 1;
    }
    if (t > 4.5) {
      const a = 0.12 + 0.08 * Math.sin(t * 4.2 + i * 2);
      ctx.fillStyle = 'rgba(70,66,60,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(bx, by - 2, 30 * unit, 7 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Fade to paper at the end of the loop.
  if (t > 8.6) {
    ctx.globalAlpha = (t - 8.6) / (LOOP - 8.6);
    ctx.fillStyle = '#d9d6cf';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  updateChip(t, tiltSum);
}

function updateChip(t, tiltSum) {
  const phase = t < SHAKE_IN ? 'at rest' : t < SHAKE_END ? 'liquefying' : t < SET_T ? 'setting' : 'settled';
  if (phase !== lastPhase) {
    phaseEl.textContent = phase;
    lastPhase = phase;
  }
  const tiltTxt = 'Σ tilt ' + tiltSum.toFixed(0) + '°';
  if (tiltTxt !== lastTilt) {
    tiltEl.textContent = tiltTxt;
    lastTilt = tiltTxt;
  }
}

function frame(nowMs) {
  draw((nowMs / 1000) % LOOP);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
