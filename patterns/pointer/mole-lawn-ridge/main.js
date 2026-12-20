/**
 * Mole lawn ridge. A cutaway of a mowed lawn: the cursor leads a mole tunnelling just
 * beneath the turf. While it travels it raises a soil ridge that follows it; when the
 * pointer and the mole both come to rest, the ridge gathers and erupts into a molehill.
 * Strata, stones and buried worms are drawn in section.
 */

// --- Tunables --------------------------------------------------------------------------------
const REST_MS = 300;     // the pointer must rest this long before the mole sets off
const MOLE_SPEED = 330;  // px/s at full pace (scene units)
const SPEED_RAMP = 0.35; // seconds to reach full pace
const RIDGE_RAMP = 0.45; // seconds for the ridge to reach full height
const RIDGE_H = 90;      // ridge height (scene units)
const RIDGE_W = 200;     // ridge half width (scene units)
const HOLD_MS = 120;     // rest before the ridge gathers into a hill
const ERUPT_MS = 550;    // eruption duration
const MOUND_H = 200;     // molehill height (scene units)
const MOUND_W = 140;     // molehill half width (scene units)
const HOME_X = 0.13;     // where the mole sleeps, share of the width
const SURF_Y = 0.345;    // turf line, share of the height (about a third down the frame)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const hillsEl = document.querySelector('[data-hills]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, u = 1, SURF = 0, TOP_BOT = 0, SUB_BOT = 0, CLAY_BOT = 0;
let tufts = [], worms = [], stones = [], cracks = [];
let ridgeE = 0, lastChip = '';

const ptr = { x: 0, y: 0, has: false, lastMove: -1e9 };
const mole = { x: 0, depth: 75, dir: 1, state: 'rest', digAt: 0, stopAt: 0, eruptAt: 0, trail: [] };
const piles = [];
const crumbs = [];

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = clamp(Math.min(W / 1280, H / 720), 0.3, 1.25);
  SURF = H * SURF_Y;
  TOP_BOT = SURF + H * 0.417; // loam band, about 300 px tall on the 720-tall frame
  SUB_BOT = TOP_BOT + H * 0.072;
  CLAY_BOT = SUB_BOT + H * 0.067;
  tufts = [];
  for (let x = 8; x < W - 4; x += 26 * u) tufts.push({ x, h: (9 + ((x * 0.37) % 6)) * u });
  worms = [
    { xr: 0.26, d: 40, len: 62, ph: 0.4 },
    { xr: 0.585, d: 54, len: 52, ph: 2.3 },
    { xr: 0.80, d: 150, len: 68, ph: 4.1 },
  ].map((w) => ({ x: w.xr * W, y: SURF + w.d * u, len: w.len * u, ph: w.ph }));
  stones = [
    [0.35, 150, 13], [0.52, 118, 9], [0.68, 172, 14], [0.88, 136, 8], [0.15, 380, 11], [0.75, 340, 10],
  ].map((s) => ({ x: s[0] * W, y: SURF + s[1] * u, r: s[2] * u }));
  cracks = [
    [[0.2, 0.925], [0.3, 0.952], [0.42, 0.93]],
    [[0.6, 0.945], [0.7, 0.975], [0.8, 0.94]],
    [[0.44, 0.972], [0.56, 0.99]],
  ].map((pts) => pts.map((p) => [p[0] * W, p[1] * H]));
  if (!mole.x) mole.x = HOME_X * W;
  mole.x = clamp(mole.x, 30, W - 30);
}

function update(now, dt) {
  const rest = ptr.has && now - ptr.lastMove > REST_MS;
  if (mole.state === 'rest' && rest) {
    mole.state = 'dig';
    mole.digAt = now;
    mole.trail.push({ x: mole.x, d: mole.depth });
  } else if (mole.state === 'rest2' && !rest) {
    mole.state = 'dig';
    mole.digAt = now;
  }

  if (mole.state === 'dig') {
    const tx = clamp(ptr.x, W * 0.12, W * 0.84);
    const td = clamp(ptr.y - SURF, 70 * u, 190 * u);
    const digT = (now - mole.digAt) / 1000;
    const v = MOLE_SPEED * u * Math.min(1, digT / SPEED_RAMP);
    const dx = tx - mole.x;
    if (Math.abs(dx) > 0.5) mole.dir = dx > 0 ? 1 : -1;
    const step = Math.min(Math.abs(dx), v * dt);
    mole.x += mole.dir * step;
    mole.depth += (td - mole.depth) * Math.min(1, dt * 2.2);
    const lastPt = mole.trail[mole.trail.length - 1];
    if (!lastPt || Math.abs(mole.x - lastPt.x) > 12 * u) {
      mole.trail.push({ x: mole.x, d: mole.depth });
      if (mole.trail.length > 120) mole.trail.shift();
    }
    if (Math.abs(dx) < 10 * u && rest) {
      mole.state = 'pile';
      mole.stopAt = now;
    }
    const eT = Math.pow(Math.min(1, digT / RIDGE_RAMP), 3);
    ridgeE += (eT - ridgeE) * Math.min(1, dt * 6);
  } else {
    ridgeE += (0 - ridgeE) * Math.min(1, dt * 4);
    if (mole.state === 'pile' && now - mole.stopAt > HOLD_MS) {
      mole.state = 'erupt';
      mole.eruptAt = now;
      piles.push(makePile(mole.x, now));
      for (let i = 0; i < 22; i++) {
        crumbs.push({
          x: mole.x + (Math.random() * 2 - 1) * 30 * u,
          y: SURF - 16 * u,
          vx: (Math.random() * 2 - 1) * 150 * u,
          vy: -(260 + Math.random() * 260) * u,
          r: (3.5 + Math.random() * 2.5) * u,
        });
      }
    } else if (mole.state === 'erupt' && now - mole.eruptAt > ERUPT_MS) {
      mole.state = 'rest2';
    }
  }

  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.vy += 1500 * u * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.y > SURF + 4) crumbs.splice(i, 1);
  }

  const chip = mole.state === 'dig' ? 'TUNNELLING'
    : mole.state === 'pile' ? 'GATHERING'
    : mole.state === 'erupt' ? 'ERUPTING'
    : 'RESTING';
  if (chip !== lastChip) {
    stateEl.textContent = chip;
    lastChip = chip;
  }
  const hills = 'HILLS ' + String(piles.length).padStart(2, '0');
  if (hillsEl.textContent !== hills) hillsEl.textContent = hills;
}

function makePile(x, now) {
  const dots = [];
  for (let i = 0; i < 34; i++) {
    dots.push({
      dx: (Math.random() + Math.random() - 1) * MOUND_W * u,
      dy: -Math.random() * MOUND_H * u,
      r: (3 + Math.random() * 3.6) * u,
      c: i % 3,
    });
  }
  for (let i = 0; i < 18; i++) {
    dots.push({
      dx: (Math.random() * 2 - 1) * (MOUND_W + 34) * u,
      dy: (2 + Math.random() * 5) * u,
      r: (2.5 + Math.random() * 2) * u,
      c: i % 3,
    });
  }
  return { x, born: now, dots };
}

function bump(x) {
  if (ridgeE <= 0.003) return 0;
  const d = (x - mole.x) / (RIDGE_W * u);
  if (d <= -1 || d >= 1) return 0;
  const s = 1 - d * d;
  return RIDGE_H * u * ridgeE * s * s;
}
const surfaceY = (x) => SURF - bump(x);

function drawMole(tt) {
  const my = SURF + mole.depth;
  const digging = mole.state === 'dig';
  const bob = mole.state === 'erupt' ? -14 * u : 0;
  ctx.save();
  ctx.translate(mole.x, my + bob);
  ctx.beginPath();
  ctx.ellipse(0, 0, 118 * u, 58 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2f26';
  ctx.fill();
  // Light outline so the dark body reads plainly against the loam.
  ctx.strokeStyle = 'rgba(240, 233, 214, 0.9)';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-6 * u, 22 * u, 66 * u, 25 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#554636';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mole.dir * 110 * u, -16 * u, 17 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d98d9c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mole.dir * 62 * u, -26 * u, 5.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#16100b';
  ctx.fill();
  const scrub = digging ? Math.sin(tt * 18) * 8 * u : 0;
  ctx.fillStyle = '#d9a8a0';
  for (const off of [-27, 27]) {
    ctx.beginPath();
    ctx.ellipse(mole.dir * 62 * u + off * u, 40 * u + scrub * (off > 0 ? 1 : -0.6), 19 * u, 12 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTurf(tt) {
  const sw = 84 * u;
  const greens = ['#79a854', '#679646'];
  const n = Math.ceil(W / sw);
  for (let i = 0; i < n; i++) {
    const x0 = i * sw;
    const x1 = Math.min(W, x0 + sw);
    ctx.beginPath();
    ctx.moveTo(x0, surfaceY(x0));
    for (let x = x0; x <= x1; x += 12) ctx.lineTo(x, surfaceY(x));
    ctx.lineTo(x1, surfaceY(x1) + 18 * u);
    for (let x = x1; x >= x0; x -= 12) ctx.lineTo(x, surfaceY(x) + 18 * u);
    ctx.closePath();
    ctx.fillStyle = greens[i % 2];
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, surfaceY(0));
  for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, surfaceY(x));
  ctx.strokeStyle = '#3c5a2f';
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  ctx.lineWidth = 2 * u;
  ctx.lineCap = 'round';
  for (const t of tufts) {
    const gy = surfaceY(t.x);
    const bb = clamp(bump(t.x) / (RIDGE_H * u), 0, 1);
    const sway = Math.sin(tt * 1.3 + t.x * 0.05) * 1.6 * u;
    // Grass on the crest is lifted and leans away from the swell's centre.
    const lean = bb > 0.05 ? Math.sign(t.x - mole.x || 1) * bb * 7 * u : 0;
    const h = t.h * (1 + bb * 0.5);
    ctx.strokeStyle = '#4f7d38';
    ctx.beginPath();
    ctx.moveTo(t.x, gy + 1);
    ctx.quadraticCurveTo(t.x - 2 * u + sway + lean, gy - h * 0.6, t.x - 3 * u + sway + lean, gy - h);
    ctx.moveTo(t.x, gy + 1);
    ctx.quadraticCurveTo(t.x + 1 * u + sway + lean, gy - h * 0.7, t.x + 2.5 * u + sway + lean, gy - h * 0.85);
    ctx.stroke();
  }

  // Stretched turf lightens along the crest of the travelling ridge.
  if (ridgeE > 0.2) {
    ctx.beginPath();
    ctx.moveTo(mole.x - RIDGE_W * u, surfaceY(mole.x - RIDGE_W * u));
    for (let x = mole.x - RIDGE_W * u; x <= mole.x + RIDGE_W * u; x += 12) ctx.lineTo(x, surfaceY(x));
    ctx.strokeStyle = `rgba(196, 224, 148, ${0.55 * ridgeE})`;
    ctx.lineWidth = 7 * u;
    ctx.stroke();
  }

  // Cracked earth along the crest.
  if (ridgeE > 0.3) {
    ctx.strokeStyle = `rgba(56, 40, 22, ${0.7 * ridgeE})`;
    ctx.lineWidth = 2.5 * u;
    const w = RIDGE_W * u;
    for (const c of [[-0.72, 13], [-0.38, 9], [-0.05, 15], [0.3, 10], [0.62, 13]]) {
      const cx = mole.x + c[0] * w;
      const gy = surfaceY(cx) + 2.5 * u;
      ctx.beginPath();
      ctx.moveTo(cx - c[1] * u, gy);
      ctx.quadraticCurveTo(cx, gy + 5 * u, cx + c[1] * u, gy);
      ctx.stroke();
    }
    for (const c of [[-0.55, 8], [0.18, 10], [0.47, 7]]) {
      const cx = mole.x + c[0] * w;
      const gy = surfaceY(cx) + 2 * u;
      ctx.beginPath();
      ctx.moveTo(cx, gy);
      ctx.lineTo(cx + 2 * u, gy + c[1] * u);
      ctx.stroke();
    }
  }
}

function drawPiles(now) {
  const dotCols = ['#8a7154', '#69533c', '#96805f'];
  for (const p of piles) {
    const pr = Math.min(1, (now - p.born) / ERUPT_MS);
    const pe = 1 - Math.pow(1 - pr, 3);
    const h = MOUND_H * u * pe;
    const w = MOUND_W * u * (0.55 + 0.45 * pe);
    ctx.beginPath();
    ctx.moveTo(p.x - w, SURF + 3);
    ctx.quadraticCurveTo(p.x - w * 0.55, SURF - h * 0.92, p.x, SURF - h);
    ctx.quadraticCurveTo(p.x + w * 0.55, SURF - h * 0.92, p.x + w, SURF + 3);
    ctx.closePath();
    ctx.fillStyle = '#7a6247';
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 34, 18, 0.45)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    for (const d of p.dots) {
      const yy = d.dy * pe;
      if (-yy > h + 2 * u) continue;
      // Keep loose dots on the mound's flanks (or spilled at its base), never floating beside it.
      const edge = yy < 0 ? w * Math.sqrt(Math.max(0, 1 + yy / h)) + 3 * u : w + 44 * u;
      if (Math.abs(d.dx) > edge) continue;
      ctx.beginPath();
      ctx.arc(p.x + d.dx, SURF + yy, d.r, 0, Math.PI * 2);
      ctx.fillStyle = dotCols[d.c];
      ctx.fill();
    }
    if (pr > 0.8) {
      const cp = (pr - 0.8) / 0.2;
      ctx.beginPath();
      ctx.ellipse(p.x, SURF - h + 13 * u, 34 * u * cp, 13 * u * cp, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#241a10';
      ctx.fill();
    }
  }
  for (const c of crumbs) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = '#553f28';
    ctx.fill();
  }
}

function draw(now) {
  const tt = now / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#eef2e3';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#787b80';
  ctx.fillRect(0, CLAY_BOT, W, H - CLAY_BOT);
  ctx.strokeStyle = '#5f6266';
  ctx.lineWidth = 2 * u;
  for (const pts of cracks) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.fillStyle = '#b07947';
  ctx.fillRect(0, SUB_BOT, W, CLAY_BOT - SUB_BOT);
  ctx.fillStyle = '#6b523a';
  ctx.fillRect(0, TOP_BOT, W, SUB_BOT - TOP_BOT);

  ctx.beginPath();
  ctx.moveTo(0, TOP_BOT);
  ctx.lineTo(0, surfaceY(0) + 18 * u);
  for (let x = 0; x <= W + 16; x += 16) ctx.lineTo(x, surfaceY(x) + 18 * u);
  ctx.lineTo(W, TOP_BOT);
  ctx.closePath();
  ctx.fillStyle = '#5a4630';
  ctx.fill();

  if (mole.trail.length > 1) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(mole.trail[0].x, SURF + mole.trail[0].d);
    for (let i = 1; i < mole.trail.length; i++) ctx.lineTo(mole.trail[i].x, SURF + mole.trail[i].d);
    ctx.lineTo(mole.x, SURF + mole.depth);
    ctx.strokeStyle = 'rgba(36, 26, 16, 0.55)';
    ctx.lineWidth = 52 * u;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.5)';
    ctx.lineWidth = 30 * u;
    ctx.stroke();
  }

  for (const w of worms) {
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const px = w.x + (f - 0.5) * w.len + Math.sin(tt * 1.8 + w.ph + f * 4) * 3 * u;
      const py = w.y + Math.sin(tt * 1.2 + w.ph * 2 + f * 5) * 3.5 * u;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#cf8d7c';
    ctx.lineWidth = 7 * u;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  for (const s of stones) {
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74, 56, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 28, 16, 0.5)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
  }

  drawMole(tt);
  drawTurf(tt);
  drawPiles(now);

  ctx.font = `600 ${Math.round(10 * u)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = (2 * u) + 'px';
  ctx.fillStyle = '#d8c9a4';
  ctx.fillText('LOAM', 22 * u, TOP_BOT - 20 * u);
  ctx.fillStyle = '#4a3116';
  ctx.fillText('CLAY', 22 * u, (SUB_BOT + CLAY_BOT) / 2);
  ctx.fillStyle = '#33363b';
  ctx.fillText('BEDROCK', 22 * u, CLAY_BOT + 26 * u);
  ctx.letterSpacing = '0px';
  ctx.textBaseline = 'alphabetic';
}

window.addEventListener('pointermove', (e) => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  ptr.has = true;
  ptr.lastMove = performance.now();
});
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) document.fonts.load('600 12px "Inter Var"').catch(() => {});

layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(now, dt);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
