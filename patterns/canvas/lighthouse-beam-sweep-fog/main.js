/**
 * Lighthouse beam through fog, on one clock. The beam is a cached gradient sprite rotated
 * around the lamp each frame; fog blobs drifting across the scene are lit again additively
 * whenever they fall inside the beam's angular width, which is what makes the cone read as
 * volumetric. Waves roll below the horizon and their whitecaps flare when the beam's water
 * intersection passes them. The headland and tower are baked offscreen and drawn over the
 * beam so the light disappears behind the rock on its seaward rounds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_PERIOD = 7;    // seconds per full rotation
const WAVE_COUNT = 20;
const FOG_BLOBS = 16;
const STAR_COUNT = 90;
const SEA_TOP = 0.6;      // horizon height, share of the viewport height
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 33113;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wrapPi = (x) => ((x + Math.PI) % TAU + TAU) % TAU - Math.PI;

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.4)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
function makeBlob(rgb) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 64, 0, 128, 64, 120);
  grad.addColorStop(0, `rgba(${rgb},0.8)`);
  grad.addColorStop(0.5, `rgba(${rgb},0.34)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const v = g.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 128);
  return c;
}
function makeBeam(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const hz = g.createLinearGradient(0, 0, w, 0);
  hz.addColorStop(0, 'rgba(255,243,212,0.95)');
  hz.addColorStop(1, 'rgba(255,243,212,0)');
  g.fillStyle = hz;
  g.fillRect(0, 0, w, h);
  const v = g.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  return c;
}
const GLOW_LAMP = makeGlow('255,232,186');
const FOG_SPR = makeBlob('188,205,224');
const BEAM = makeBeam(640, 84);
const BEAM_WIDE = makeBeam(640, 210);

const WAVES = [];
for (let i = 0; i < WAVE_COUNT; i++) {
  const caps = [];
  for (let k = 0; k < 8; k++) caps.push(rnd());
  WAVES.push({ ph: rnd() * TAU, sp: 5 + i * 0.5, wl: 80 + i * 12, amp: 1.2 + i * 0.3, caps });
}
const FOGS = [];
for (let i = 0; i < FOG_BLOBS; i++) {
  FOGS.push({ u: rnd(), yo: rnd(), w: 0.35 + 0.5 * rnd(), h: 0.35 + 0.5 * rnd(), sp: 0.006 + 0.012 * rnd(), ph: rnd() * TAU });
}
const STARS = [];
for (let i = 0; i < STAR_COUNT; i++) {
  STARS.push({ x: rnd(), y: rnd() * 0.92, s: 0.8 + 1.4 * rnd(), ph: rnd() * TAU, sp: 0.5 + 1.6 * rnd(), b: 0.3 + 0.6 * rnd() });
}

let width = 1;
let height = 1;
let horizon = 1;
let hitY = 1;
let beamLen = 10;
const lamp = { x: 0, y: 0 };
let headCanvas = null;
let skyGrad = null;
let seaGrad = null;
let bandGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  horizon = height * SEA_TOP;
  hitY = horizon + height * 0.18;
  beamLen = width * 1.6;
  lamp.x = width * 0.775;
  lamp.y = horizon - height * 0.3;

  skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
  skyGrad.addColorStop(0, '#060d19');
  skyGrad.addColorStop(0.75, '#12233a');
  skyGrad.addColorStop(1, '#1b314d');
  seaGrad = ctx.createLinearGradient(0, horizon, 0, height);
  seaGrad.addColorStop(0, '#0b1626');
  seaGrad.addColorStop(1, '#0e1e33');
  bandGrad = ctx.createLinearGradient(0, horizon - height * 0.05, 0, horizon + height * 0.06);
  bandGrad.addColorStop(0, 'rgba(44,74,110,0)');
  bandGrad.addColorStop(0.5, 'rgba(44,74,110,0.5)');
  bandGrad.addColorStop(1, 'rgba(44,74,110,0)');

  headCanvas = document.createElement('canvas');
  headCanvas.width = Math.round(width * DPR);
  headCanvas.height = Math.round(height * DPR);
  const g = headCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#0d1520';
  g.beginPath();
  g.moveTo(width * 0.6, height + 4);
  g.lineTo(width * 0.6, horizon + height * 0.02);
  for (let x = width * 0.6; x <= width; x += 14) {
    const y = horizon - height * 0.02 - (Math.sin(x * 0.006 + 1.2) * 0.5 + Math.sin(x * 0.017 + 3) * 0.3 + Math.sin(x * 0.041) * 0.2) * height * 0.055 - height * 0.01;
    g.lineTo(x, y);
  }
  g.lineTo(width, height + 4);
  g.closePath();
  g.fill();
  g.strokeStyle = '#233448';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let x = width * 0.6; x <= width; x += 14) {
    const y = horizon - height * 0.02 - (Math.sin(x * 0.006 + 1.2) * 0.5 + Math.sin(x * 0.017 + 3) * 0.3 + Math.sin(x * 0.041) * 0.2) * height * 0.055 - height * 0.01;
    if (x === width * 0.6) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = '#161f2c';
  g.beginPath();
  g.moveTo(lamp.x - width * 0.016, horizon + height * 0.045);
  g.lineTo(lamp.x - width * 0.009, lamp.y + height * 0.02);
  g.lineTo(lamp.x + width * 0.009, lamp.y + height * 0.02);
  g.lineTo(lamp.x + width * 0.016, horizon + height * 0.045);
  g.closePath();
  g.fill();
  g.fillStyle = '#101824';
  g.fillRect(lamp.x - width * 0.014, lamp.y + height * 0.012, width * 0.028, height * 0.012);
  g.fillStyle = '#1e2a3a';
  g.fillRect(lamp.x - width * 0.011, lamp.y - height * 0.012, width * 0.022, height * 0.026);
}

function waveY(x, i, wall) {
  const wv = WAVES[i];
  const y0 = horizon + Math.pow(i / (WAVE_COUNT - 1), 1.4) * (height - horizon) * 0.9 + 6;
  return y0 + Math.sin((x / wv.wl) * TAU + wall * wv.sp * 0.4 + wv.ph) * wv.amp * 0.6 + Math.sin(x * 0.006 - wall * (1 + i * 0.15)) * wv.amp * 0.4;
}

function draw(nowMs) {
  const wall = nowMs / 1000;
  const a = Math.PI - (wall * TAU) / BEAM_PERIOD;
  const bdx = Math.cos(a);
  const bdy = Math.sin(a);
  let hitX = -10000;
  let sweep = 0;
  if (bdy > 0.06) {
    hitX = lamp.x + bdx * ((hitY - lamp.y) / bdy);
    sweep = Math.min(1, bdy * 2.2);
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizon);
  ctx.fillStyle = '#c8d4e8';
  for (let i = 0; i < STARS.length; i++) {
    const st = STARS[i];
    const tw = Math.sin(wall * st.sp + st.ph);
    ctx.globalAlpha = st.b * (0.3 + 0.7 * tw * tw);
    ctx.fillRect(st.x * width, st.y * horizon * 0.95, st.s, st.s);
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, horizon - height * 0.05, width, height * 0.11);
  ctx.globalAlpha = 1;
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizon, width, height - horizon);

  ctx.save();
  ctx.translate(lamp.x, lamp.y);
  ctx.rotate(a);
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.82 + 0.18 * Math.sin(wall * 1.3);
  ctx.globalAlpha = 0.15 * pulse;
  ctx.drawImage(BEAM_WIDE, 0, -105, beamLen, 210);
  ctx.globalAlpha = 0.32 * pulse;
  ctx.drawImage(BEAM, 0, -42, beamLen, 84);
  ctx.restore();

  for (let i = 0; i < FOGS.length; i++) {
    const f = FOGS[i];
    const bw = f.w * width * 0.6;
    const bh = f.h * height * 0.3;
    const x = (((f.u + wall * f.sp) % 1.35) - 0.15) * width;
    const y = f.yo * horizon;
    ctx.globalAlpha = 0.05 + 0.025 * Math.sin(wall * 0.25 + f.ph);
    ctx.drawImage(FOG_SPR, x - bw / 2, y - bh / 2, bw, bh);
  }

  for (let i = 0; i < WAVE_COUNT; i++) {
    const wv = WAVES[i];
    ctx.globalAlpha = 0.12 + 0.22 * (i / WAVE_COUNT);
    ctx.strokeStyle = '#3f5c7c';
    ctx.lineWidth = 1 + i * 0.08;
    ctx.beginPath();
    for (let x = 0; x <= width + 20; x += 20) {
      const y = waveY(x, i, wall);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#cfe2f2';
    for (let k = 0; k < wv.caps.length; k++) {
      const xu = (wv.caps[k] + wall * 0.008 * (1 + i * 0.2)) % 1;
      const x = xu * width;
      const y = waveY(x, i, wall);
      const s2 = Math.sin(wall * 2 + wv.ph + k * 2.3);
      const boost = sweep * Math.exp(-((x - hitX) * (x - hitX)) / 26000);
      ctx.globalAlpha = Math.min(0.9, 0.06 + 0.22 * s2 * s2 + boost * 0.5);
      ctx.fillRect(x, y - 1, 9 + i, 1.6);
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (sweep > 0.01) {
    ctx.globalAlpha = 0.1 * sweep;
    ctx.drawImage(GLOW_LAMP, hitX - 170, hitY - 55, 340, 110);
  }
  for (let i = 0; i < FOGS.length; i++) {
    const f = FOGS[i];
    const bw = f.w * width * 0.6;
    const bh = f.h * height * 0.3;
    const x = (((f.u + wall * f.sp) % 1.35) - 0.15) * width;
    const y = f.yo * horizon;
    const dx2 = x - lamp.x;
    const dy2 = y - lamp.y;
    const dist = Math.sqrt(dx2 * dx2 + dy2 * dy2);
    const diff = wrapPi(Math.atan2(dy2, dx2) - a);
    if (diff > -0.15 && diff < 0.15) {
      const br = (1 - Math.abs(diff) / 0.15) * Math.max(0, 1 - dist / beamLen) * (0.82 + 0.18 * Math.sin(wall * 1.3));
      ctx.globalAlpha = 0.12 * br;
      ctx.drawImage(FOG_SPR, x - bw / 2, y - bh / 2, bw, bh);
    }
  }
  ctx.restore();

  ctx.globalAlpha = 1;
  ctx.drawImage(headCanvas, 0, 0, width, height);
  ctx.globalAlpha = 0.5 * (0.85 + 0.15 * Math.sin(wall * 1.3));
  ctx.drawImage(GLOW_LAMP, lamp.x - 55, lamp.y - 55, 110, 110);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9c4';
  ctx.beginPath();
  ctx.arc(lamp.x, lamp.y, 3, 0, TAU);
  ctx.fill();

  const deg = Math.round(((a * 180 / Math.PI) % 360 + 360) % 360);
  const fog = Math.round(62 + 16 * Math.sin(wall * 0.09));
  readoutEl.textContent = `beam ${String(deg).padStart(3, '0')}° · fog ${fog}%`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
