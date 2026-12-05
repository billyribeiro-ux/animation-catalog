/**
 * Weather card umbrella bloom. A press flicks the packed sheath; the nine ribs pivot out in a
 * left-to-right wave with a slight cloth overshoot while the scalloped canopy stretches taut,
 * and rain beads that reach the canopy afterwards deflect off its curve with splash droplets.
 */
// --- Tunables ---------------------------------------------------------------------------------
const RIBS = 9; // ribs in the canopy
const RIB_LEN = 188; // rib length in canvas pixels
const WAVE_STAGGER = 0.13; // seconds between neighbouring ribs starting
const RIB_TIME = 0.6; // seconds for one rib to fan out
const WAVE_START = 0.3; // seconds after the press before the first rib moves
const SPREAD = 156; // total degrees of canopy spread when open
const BEADS = 54; // rain beads on screen
const BEAD_SPEED = 420; // average bead fall speed, px/s
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const card = document.querySelector('[data-card]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const W = 940;
const H = 540;
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const P = { x: 614, y: 205 };
const RAD = Math.PI / 180;

// Static dusk backdrop, painted once.
const bg = document.createElement('canvas');
bg.width = Math.round(W * DPR);
bg.height = Math.round(H * DPR);
const bctx = bg.getContext('2d');
bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
const sky = bctx.createLinearGradient(0, 0, 0, H);
sky.addColorStop(0, '#2c3742');
sky.addColorStop(0.65, '#212a34');
sky.addColorStop(1, '#181f28');
bctx.fillStyle = sky;
bctx.fillRect(0, 0, W, H);
for (const [cx, cy, r, a] of [[240, 90, 190, 0.06], [700, 60, 240, 0.05], [500, 140, 300, 0.04]]) {
  const cloud = bctx.createRadialGradient(cx, cy, 10, cx, cy, r);
  cloud.addColorStop(0, `rgba(220,232,245,${a})`);
  cloud.addColorStop(1, 'rgba(220,232,245,0)');
  bctx.fillStyle = cloud;
  bctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}
bctx.fillStyle = 'rgba(10,14,19,0.55)';
bctx.fillRect(0, H - 26, W, 26);

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const backOut = (x) => {
  const c = 1.4;
  const t = x - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
};

const FULL = [];
const FURL = [];
for (let i = 0; i < RIBS; i++) {
  FULL.push((-SPREAD / 2 + (i * SPREAD) / (RIBS - 1)) * RAD);
  FURL.push((2 + (i - (RIBS - 1) / 2) * 2) * RAD);
}

let mode = 'idle'; // idle | opening | open | closing
let modeStart = 0;
let now = 0;

card.addEventListener('click', () => {
  if (mode === 'idle') {
    mode = 'opening';
    modeStart = now;
  } else if (mode === 'open') {
    mode = 'closing';
    modeStart = now;
  }
});

function ribOpen(i) {
  const t = now - modeStart;
  if (mode === 'opening' || mode === 'open') {
    const raw = clamp01((t - WAVE_START - WAVE_STAGGER * i) / RIB_TIME);
    return backOut(raw);
  }
  if (mode === 'closing') {
    return 1 - clamp01((t - 0.05 * i) / 0.35);
  }
  return 0;
}

// Rain beads.
const beads = [];
for (let i = 0; i < BEADS; i++) {
  beads.push({ x: Math.random() * W, y: Math.random() * H, vy: BEAD_SPEED + Math.random() * 160, r: 1.8 + Math.random() * 1.6, vx: 0, def: false });
}
const splashes = [];

// The tie strap that holds the sheath shut, released on the flick.
const strap = { live: false, t0: 0 };

let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  now = ts / 1000;
  const t = now - modeStart;

  if (mode === 'opening' && t > WAVE_START + WAVE_STAGGER * (RIBS - 1) + RIB_TIME + 0.15) mode = 'open';
  if (mode === 'closing' && t > 0.05 * (RIBS - 1) + 0.4) mode = 'idle';
  if (mode === 'opening' && !strap.live && t > 0.15) {
    strap.live = true;
    strap.t0 = now;
  }
  if (strap.live && now - strap.t0 > 1.2) strap.live = false;

  const oi = [];
  let oiAvg = 0;
  for (let i = 0; i < RIBS; i++) {
    oi.push(ribOpen(i));
    oiAvg += oi[i] / RIBS;
  }

  // Bead physics with canopy deflection.
  const collide = oiAvg > 0.55;
  const R = RIB_LEN * 1.02;
  for (const b of beads) {
    if (b.def) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 1100 * dt;
    } else {
      b.y += b.vy * dt;
      if (collide && b.vy > 0) {
        const dx = b.x - P.x;
        if (Math.abs(dx) < R * 0.97 && b.y > P.y - 6) {
          const ys = P.y - Math.sqrt(Math.max(0, R * R - dx * dx));
          if (b.y >= ys) {
            b.def = true;
            b.vx = (dx >= 0 ? 1 : -1) * (120 + Math.random() * 90) + dx * 0.5;
            b.vy = -80 - Math.random() * 70;
            splashes.push({ x: b.x, y: ys, vx: (dx >= 0 ? 1 : -1) * (60 + Math.random() * 50), vy: -140 - Math.random() * 80, life: 0.38 });
            splashes.push({ x: b.x, y: ys, vx: (Math.random() - 0.5) * 90, vy: -100 - Math.random() * 60, life: 0.32 });
          }
        }
      }
    }
    if (b.y > H + 16 || b.x < -20 || b.x > W + 20) {
      b.def = false;
      b.vx = 0;
      b.x = Math.random() * W;
      b.y = -16 - Math.random() * 60;
      b.vy = BEAD_SPEED + Math.random() * 160;
    }
  }
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i];
    s.life -= dt;
    if (s.life <= 0) {
      splashes.splice(i, 1);
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 1300 * dt;
  }

  draw(oi, oiAvg, t);
  requestAnimationFrame(frame);
}

function draw(oi, oiAvg, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // Rain beads behind the umbrella.
  ctx.fillStyle = 'rgba(190,215,240,0.72)';
  for (const b of beads) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Splash droplets on the canopy.
  for (const s of splashes) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, 1.6 + s.life, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(214,234,252,${Math.max(0, s.life / 0.38)})`;
    ctx.fill();
  }

  // The tie strap, tumbling away after the flick.
  if (strap.live) {
    const st = now - strap.t0;
    const alpha = 1 - clamp01((st - 0.6) / 0.6);
    ctx.save();
    ctx.translate(P.x + 220 * st, P.y - 68 - 160 * st + 750 * st * st);
    ctx.rotate(st * 9);
    ctx.strokeStyle = `rgba(138,74,42,${alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.restore();
  }

  const flick = mode === 'opening' || mode === 'open' ? 5 * Math.exp(-t * 5) * Math.sin(t * 26) : 0;
  ctx.save();
  ctx.translate(P.x, P.y);
  ctx.rotate((flick * Math.PI) / 180);
  ctx.translate(-P.x, -P.y);

  const tips = [];
  for (let i = 0; i < RIBS; i++) {
    const ang = FURL[i] + (FULL[i] - FURL[i]) * oi[i];
    tips.push({ x: P.x + Math.sin(ang) * RIB_LEN, y: P.y - Math.cos(ang) * RIB_LEN });
  }

  // Canopy panels: sagging while the wave passes, taut with a flutter when stretched.
  for (let i = 0; i < RIBS - 1; i++) {
    const o = (oi[i] + oi[i + 1]) / 2;
    if (o < 0.02) continue;
    const midA = (FURL[i] + (FULL[i] - FURL[i]) * oi[i] + FURL[i + 1] + (FULL[i + 1] - FURL[i + 1]) * oi[i + 1]) / 2;
    const flutter = o < 0.985 ? 0.028 * Math.sin(t * 14 + i * 2.1) * o : 0;
    const cr = RIB_LEN * (0.8 + 0.3 * o + flutter);
    ctx.beginPath();
    ctx.moveTo(P.x, P.y);
    ctx.lineTo(tips[i].x, tips[i].y);
    ctx.quadraticCurveTo(P.x + Math.sin(midA) * cr, P.y - Math.cos(midA) * cr, tips[i + 1].x, tips[i + 1].y);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(217,148,48,0.95)' : 'rgba(232,166,60,0.95)';
    ctx.fill();
    if (o > 0.08) {
      ctx.strokeStyle = 'rgba(122,76,16,0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Ribs, tips, pole and handle.
  ctx.strokeStyle = '#3f454e';
  ctx.lineWidth = 3;
  for (let i = 0; i < RIBS; i++) {
    ctx.beginPath();
    ctx.moveTo(P.x, P.y);
    ctx.lineTo(tips[i].x, tips[i].y);
    ctx.stroke();
  }
  ctx.fillStyle = '#575e68';
  for (const tip of tips) {
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#3f454e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(P.x, P.y);
  ctx.lineTo(P.x, 452);
  ctx.stroke();
  ctx.strokeStyle = '#7a5230';
  ctx.beginPath();
  ctx.arc(P.x - 28, 452, 28, 0, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(P.x, P.y, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#333a44';
  ctx.fill();

  ctx.restore();
}
requestAnimationFrame(frame);
