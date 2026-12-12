/**
 * Gold pan. The pointer stirs a swirling wash inside the pan: the current carries light
 * sediment up the slope and over the rim, while heavy gold flecks lag behind, drop into
 * the riffle notches and glint in the sun. Pure 2D canvas, pointer-driven.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAGE_W = 1280;
const STAGE_H = 720;
const PAN_CX = 820;
const PAN_CY = 374;
const PAN_R = 274; // pan radius on the 1280x720 stage
const RIFFLE_R = 0.86; // radius fraction where the riffle notches sit
const NOTCH_COUNT = 60; // riffle notches around the pan
const SAND_COUNT = 320; // light sediment grains
const GOLD_COUNT = 40; // heavy gold flecks
const WASH_RAMP = 4.5; // 1/s: how fast the wash spins up under the pointer
const SAND_FROM = 0.3; // active-wash seconds when grains start climbing
const SAND_TO = 1.75; // active-wash seconds when the pan runs clean
const GOLD_FROM = 1.05; // active-wash seconds when flecks start taking notches
const GOLD_TO = 1.85; // active-wash seconds when the last fleck is seated
const GRAMS_PER_FLECK = 0.03;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const RIVER_Y = 306;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const gramsEl = document.querySelector('[data-grams]');
const zone = document.querySelector('[data-zone]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewS = 1;
let viewOX = 0;
let viewOY = 0;
let bank = null;
let gradRim = null;
let gradFloor = null;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const smooth01 = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const sandTones = ['#8f7448', '#7c6540', '#a08654', '#6b5738'];
const grains = [];
const flecks = [];
const drops = [];
const streaks = [];
const notches = new Array(NOTCH_COUNT).fill(false);
{
  const r = rng(20261212);
  for (let i = 0; i < SAND_COUNT; i++) {
    grains.push({
      u: Math.sqrt(r()) * 0.94,
      a: r() * TAU,
      spd: 0.7 + 0.6 * r(),
      sz: 1.6 + 2.2 * r(),
      tone: (r() * 4) | 0,
      air: 0,
      dead: false,
      wx: 0,
      wy: 0,
      vx: 0,
      vy: 0,
    });
  }
  for (let i = 0; i < GOLD_COUNT; i++) {
    flecks.push({
      u: Math.sqrt(r()) * 0.8,
      a: r() * TAU,
      seat: -1,
      at: GOLD_FROM + (GOLD_TO - GOLD_FROM) * (i / GOLD_COUNT) + r() * 0.05,
      ph: r() * TAU,
      sz: 3.4 + 2.0 * r(),
    });
  }
  for (let i = 0; i < 9; i++) {
    streaks.push({ r: 0.16 + 0.62 * r(), a0: r() * TAU, len: 0.8 + 1.5 * r(), w: 1.5 + 3 * r(), al: 0.35 + 0.65 * r() });
  }
}

let wash = 0;
let active = 0;
let waterPhi = 0;
let px = -1e4;
let py = -1e4;
let seated = 0;
let lastStatus = '';
let lastGrams = '';

function paintBank() {
  const w = canvas.width;
  const h = canvas.height;
  bank = document.createElement('canvas');
  bank.width = w;
  bank.height = h;
  const b = bank.getContext('2d');
  b.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);
  const x0 = -viewOX / viewS;
  const y0 = -viewOY / viewS;
  const cw = w / DPR / viewS;
  const ch = h / DPR / viewS;
  const gr = b.createLinearGradient(0, y0, 0, RIVER_Y);
  gr.addColorStop(0, '#41555d');
  gr.addColorStop(1, '#33454d');
  b.fillStyle = gr;
  b.fillRect(x0, y0, cw, RIVER_Y - y0);
  const gb = b.createLinearGradient(0, RIVER_Y, 0, y0 + ch);
  gb.addColorStop(0, '#7f6d4e');
  gb.addColorStop(0.4, '#6b5a3f');
  gb.addColorStop(1, '#4a3d2a');
  b.fillStyle = gb;
  b.fillRect(x0, RIVER_Y, cw, y0 + ch - RIVER_Y);
  b.fillStyle = 'rgba(235,225,195,0.10)';
  b.fillRect(x0, RIVER_Y, cw, 14);
  const r = rng(9137);
  for (let i = 0; i < 130; i++) {
    const x = x0 + r() * cw;
    const y = RIVER_Y + 20 + r() * Math.max(20, y0 + ch - RIVER_Y - 26);
    const rx = 3 + r() * 12;
    b.fillStyle = ['#5c5346', '#6a6152', '#4e463a', '#77694f', '#575043'][(r() * 5) | 0];
    b.beginPath();
    b.ellipse(x, y, rx, rx * 0.66, r() * 3, 0, TAU);
    b.fill();
    b.fillStyle = 'rgba(255,240,210,0.10)';
    b.beginPath();
    b.ellipse(x - rx * 0.25, y - rx * 0.22, rx * 0.5, rx * 0.3, 0, 0, TAU);
    b.fill();
  }
  const r2 = rng(4421);
  b.strokeStyle = 'rgba(255,245,220,0.10)';
  b.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = x0 + r2() * cw;
    const y = y0 + 20 + r2() * Math.max(20, RIVER_Y - y0 - 40);
    const l = 30 + r2() * 90;
    b.beginPath();
    b.moveTo(x, y);
    b.lineTo(x + l, y);
    b.stroke();
  }
  b.fillStyle = 'rgba(26,18,10,0.40)';
  b.beginPath();
  b.ellipse(PAN_CX + 16, PAN_CY + 20, PAN_R * 1.06, PAN_R, 0, 0, TAU);
  b.fill();
  const gv = b.createRadialGradient(x0 + cw / 2, y0 + ch / 2, Math.min(cw, ch) * 0.36, x0 + cw / 2, y0 + ch / 2, Math.max(cw, ch) * 0.72);
  gv.addColorStop(0, 'rgba(15,12,8,0)');
  gv.addColorStop(1, 'rgba(15,12,8,0.42)');
  b.fillStyle = gv;
  b.fillRect(x0, y0, cw, ch);
}

function placeZone() {
  zone.style.left = 546 * viewS + viewOX + 'px';
  zone.style.top = 100 * viewS + viewOY + 'px';
  zone.style.width = 548 * viewS + 'px';
  zone.style.height = 548 * viewS + 'px';
}

function resize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(320, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  viewS = Math.min(w / STAGE_W, h / STAGE_H);
  viewOX = (w - STAGE_W * viewS) / 2;
  viewOY = (h - STAGE_H * viewS) / 2;
  gradRim = ctx.createRadialGradient(PAN_CX - PAN_R * 0.35, PAN_CY - PAN_R * 0.42, PAN_R * 0.1, PAN_CX, PAN_CY, PAN_R);
  gradRim.addColorStop(0, '#e6eaee');
  gradRim.addColorStop(0.4, '#b6bec7');
  gradRim.addColorStop(0.75, '#7e8791');
  gradRim.addColorStop(1, '#565e68');
  gradFloor = ctx.createRadialGradient(PAN_CX - PAN_R * 0.2, PAN_CY - PAN_R * 0.25, PAN_R * 0.05, PAN_CX, PAN_CY, PAN_R * 0.85);
  gradFloor.addColorStop(0, '#33383f');
  gradFloor.addColorStop(0.6, '#1e2228');
  gradFloor.addColorStop(1, '#101318');
  paintBank();
  placeZone();
}
window.addEventListener('resize', resize);

window.addEventListener('pointermove', (e) => {
  px = (e.clientX - viewOX) / viewS;
  py = (e.clientY - viewOY) / viewS;
});

function seatFleck(f) {
  const frac = (((f.a % TAU) + TAU) % TAU) / TAU;
  const want = Math.round(frac * NOTCH_COUNT) % NOTCH_COUNT;
  let chosen = -1;
  for (let pass = 0; pass < 2 && chosen < 0; pass++) {
    for (let o = 0; o < NOTCH_COUNT; o++) {
      const idx = (want + o) % NOTCH_COUNT;
      if (notches[idx]) continue;
      const lower = Math.sin((idx / NOTCH_COUNT) * TAU) > 0.05;
      if ((pass === 0) === lower) {
        chosen = idx;
        break;
      }
    }
  }
  if (chosen < 0) chosen = want;
  notches[chosen] = true;
  f.seat = chosen;
  f.u = RIFFLE_R;
}

function update(dt) {
  const dist = Math.hypot(px - PAN_CX, py - PAN_CY);
  const inside = px > -9000 && dist < PAN_R * 1.03;
  wash += ((inside ? 1 : 0) - wash) * Math.min(1, dt * WASH_RAMP);
  active += wash * dt;
  const om = 0.35 + 1.7 * wash;
  waterPhi += om * dt;
  const sandFrac = 1 - smooth01((active - SAND_FROM) / (SAND_TO - SAND_FROM));

  for (const g of grains) {
    if (g.dead) continue;
    if (g.air > 0) {
      g.air -= dt;
      g.vy += 1400 * dt;
      g.wx += g.vx * dt;
      g.wy += g.vy * dt;
      if (g.air <= 0) g.dead = true;
      continue;
    }
    if (sandFrac < 0.02) {
      g.dead = true;
      continue;
    }
    if (wash > 0.03) {
      g.u += (0.05 + 0.5 * g.u * g.u + 0.45 * (1 - sandFrac)) * wash * g.spd * dt;
      g.a += om * g.spd * dt;
      if (g.u >= 1) {
        g.air = 0.55 + Math.random() * 0.3;
        g.wx = PAN_CX + Math.cos(g.a) * PAN_R;
        g.wy = PAN_CY + Math.sin(g.a) * PAN_R;
        g.vx = -Math.sin(g.a) * om * PAN_R * 0.6 + Math.cos(g.a) * 80;
        g.vy = Math.cos(g.a) * om * PAN_R * 0.6 + Math.sin(g.a) * 80;
        if (Math.random() < 0.3 && drops.length < 48) {
          drops.push({ wx: g.wx, wy: g.wy, vx: g.vx * 0.9, vy: g.vy * 0.9, air: 0.45, sz: 2.2 });
        }
      }
    }
  }

  seated = 0;
  for (const f of flecks) {
    if (f.seat >= 0) {
      seated++;
      continue;
    }
    if (active > f.at) {
      seatFleck(f);
      seated++;
      continue;
    }
    if (wash > 0.03) {
      f.u += (0.028 + 0.16 * f.u * f.u) * wash * dt;
      f.a += om * 0.55 * dt;
      if (f.u > RIFFLE_R) f.u = RIFFLE_R;
    }
  }

  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.air -= dt;
    d.vy += 1400 * dt;
    d.wx += d.vx * dt;
    d.wy += d.vy * dt;
    if (d.air <= 0) drops.splice(i, 1);
  }

  const status = active < 0.3 ? 'PAN · FULL' : sandFrac > 0.02 ? 'PAN · WASHING' : 'GOLD SHOWING';
  const grams = (seated * GRAMS_PER_FLECK).toFixed(1) + ' g';
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  if (grams !== lastGrams) {
    gramsEl.textContent = grams;
    lastGrams = grams;
  }
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (bank) ctx.drawImage(bank, 0, 0);
  ctx.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);
  const x0 = -viewOX / viewS;
  const cw = canvas.width / DPR / viewS;
  const sandFrac = 1 - smooth01((active - SAND_FROM) / (SAND_TO - SAND_FROM));

  // slow drift on the river behind
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const span = cw + 160;
    const x = x0 + ((t * 14 + i * 231) % span) - 80;
    const y = 60 + i * 38;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 90, y);
    ctx.stroke();
  }

  // pan: rim, riffles, floor
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R, 0, TAU);
  ctx.fillStyle = gradRim;
  ctx.fill();
  for (let i = 0; i < NOTCH_COUNT; i++) {
    const a = (i / NOTCH_COUNT) * TAU;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    ctx.strokeStyle = 'rgba(8,10,14,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PAN_CX + c * PAN_R * 0.8, PAN_CY + s2 * PAN_R * 0.8);
    ctx.lineTo(PAN_CX + c * PAN_R * 0.9, PAN_CY + s2 * PAN_R * 0.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAN_CX + c * PAN_R * 0.905, PAN_CY + s2 * PAN_R * 0.905);
    ctx.lineTo(PAN_CX + c * PAN_R * 0.935, PAN_CY + s2 * PAN_R * 0.935);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.8, 0, TAU);
  ctx.fillStyle = gradFloor;
  ctx.fill();
  if (sandFrac > 0.01) {
    ctx.beginPath();
    ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.8, 0, TAU);
    ctx.fillStyle = 'rgba(128,104,66,' + (0.82 * sandFrac).toFixed(3) + ')';
    ctx.fill();
  }

  // grains still aboard, and the ones washing over the rim
  for (const g of grains) {
    if (g.dead) continue;
    ctx.fillStyle = sandTones[g.tone];
    if (g.air > 0) {
      ctx.globalAlpha = Math.max(0, Math.min(1, g.air / 0.4));
      ctx.fillRect(g.wx, g.wy, g.sz, g.sz * 0.8);
    } else {
      ctx.globalAlpha = 1;
      ctx.fillRect(PAN_CX + Math.cos(g.a) * g.u * PAN_R, PAN_CY + Math.sin(g.a) * g.u * PAN_R, g.sz, g.sz * 0.8);
    }
  }
  ctx.globalAlpha = 1;
  for (const d of drops) {
    ctx.globalAlpha = Math.max(0, Math.min(1, d.air / 0.3));
    ctx.fillStyle = 'rgba(214,236,240,0.9)';
    ctx.fillRect(d.wx, d.wy, d.sz, d.sz);
  }
  ctx.globalAlpha = 1;

  // the swirling wash
  ctx.save();
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.79, 0, TAU);
  ctx.clip();
  for (const s of streaks) {
    const a = s.a0 + waterPhi * (0.6 + s.r);
    ctx.strokeStyle = 'rgba(214,236,240,' + (s.al * (0.1 + 0.5 * wash)).toFixed(3) + ')';
    ctx.lineWidth = s.w;
    ctx.beginPath();
    ctx.arc(PAN_CX, PAN_CY, s.r * PAN_R, a, a + s.len);
    ctx.stroke();
  }
  const k = (t * 0.8) % 1;
  ctx.strokeStyle = 'rgba(220,240,245,' + ((0.06 + 0.16 * wash) * (1 - k)).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, (0.12 + 0.66 * k) * PAN_R, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // meniscus and the sun catch on the rim
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(238,248,250,0.5)';
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.985, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10,12,16,0.35)';
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.958, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,243,214,0.5)';
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.99, -2.5, -1.1);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,252,240,0.75)';
  ctx.beginPath();
  ctx.arc(PAN_CX, PAN_CY, PAN_R * 0.99, -2.35, -1.45);
  ctx.stroke();

  // gold: unseated flecks surfacing as the sediment thins, seated flecks glinting
  for (const f of flecks) {
    if (f.seat >= 0) {
      const a = (f.seat / NOTCH_COUNT) * TAU;
      const gx = PAN_CX + Math.cos(a) * PAN_R * RIFFLE_R;
      const gy = PAN_CY + Math.sin(a) * PAN_R * RIFFLE_R;
      const pulse = 0.62 + 0.38 * Math.sin(t * 2.1 + f.ph);
      const flash = (t * 0.8 + f.ph * 3) % 4 < 0.22;
      if (flash) {
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = '#ffdf8e';
        ctx.fillRect(gx - 8, gy - 7, 16, 13);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(20,14,6,0.55)';
      ctx.fillRect(gx - f.sz / 2 + 1.5, gy - f.sz / 2 + 2, f.sz, f.sz * 0.8);
      ctx.globalAlpha = 0.75 + 0.25 * pulse;
      ctx.fillStyle = '#f4bd54';
      ctx.fillRect(gx - f.sz / 2, gy - f.sz / 2, f.sz, f.sz * 0.8);
      ctx.fillStyle = '#ffe9ad';
      ctx.fillRect(gx - f.sz / 2 + 1, gy - f.sz / 2, f.sz * 0.5, f.sz * 0.4);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = 0.35 + 0.6 * (1 - sandFrac);
      ctx.fillStyle = '#e9b34e';
      ctx.fillRect(PAN_CX + Math.cos(f.a) * f.u * PAN_R, PAN_CY + Math.sin(f.a) * f.u * PAN_R, f.sz, f.sz * 0.8);
      ctx.globalAlpha = 1;
    }
  }
}

resize();
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const t = nowMs / 1000; // one division: the clock enters here in seconds
  update(dt);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
