/**
 * Leidenfrost droplets on dry iron. The whole choreography is a pure function of one wall
 * clock: drops fall in, levitate on vapour skins as skittering beads, two of them merge, and
 * the beads pop one by one until the last one leaves in a big puff of steam. Nothing touches
 * the pan, so the iron never darkens with a wet mark.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.4;        // seconds for the whole landing, skitter and puff cycle
const PAN_TEMP = 243;    // degrees C shown on the chip, above the Leidenfrost point
const PAN_RIM = 0.3;     // far rim of the pan, share of viewport height
const PUFF_TAU = 1.15;   // seconds a steam puff lives
const WISP_TAU = 1.7;    // seconds a rising wisp lives
const MERGE_FROM = 2.2;  // seconds when the two merging beads start to converge
const MERGE_AT = 2.45;   // seconds when they become one bigger bead
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panChip = document.querySelector('[data-pan]');
const waterChip = document.querySelector('[data-water]');
const phaseChip = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function makeRadial(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  return off;
}

const puffSprite = makeRadial(192, [
  [0, 'rgba(250, 252, 255, 0.95)'],
  [0.45, 'rgba(240, 246, 250, 0.5)'],
  [1, 'rgba(230, 240, 245, 0)'],
]);
const beadSprite = makeRadial(128, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.35, 'rgba(238, 248, 252, 0.98)'],
  [0.7, 'rgba(158, 196, 210, 0.85)'],
  [1, 'rgba(120, 160, 175, 0)'],
]);
const glowRed = makeRadial(256, [
  [0, 'rgba(255, 74, 24, 0.9)'],
  [0.45, 'rgba(255, 74, 24, 0.32)'],
  [1, 'rgba(255, 74, 24, 0)'],
]);

// Deterministic hammered texture, stored as fractions of the frame.
const dents = [];
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 46; i++) {
  dents.push({ x: 0.05 + 0.9 * rnd(), y: 0.38 + 0.5 * rnd(), r: 16 + 42 * rnd() });
}

// The drop schedule. Each drop: when it spawns, when it lands, from where, to where, its
// radius in 720-frame pixels, and when it pops (-1 means it merges into drop 2 instead).
const DROPS = [
  { spawn: 0.3, land: 0.78, from: [0.53, -0.08], to: [0.47, 0.55], r: 26, pop: 3.24 },
  { spawn: 0.62, land: 1.02, from: [0.7, -0.08], to: [0.63, 0.47], r: 22, pop: 3.66 },
  { spawn: 1.08, land: 1.42, from: [0.5, -0.08], to: [0.44, 0.63], r: 21, pop: 3.9 },
  { spawn: 1.3, land: 1.66, from: [0.82, -0.08], to: [0.78, 0.57], r: 23, pop: 3.46 },
  { spawn: 1.52, land: 1.9, from: [0.55, -0.08], to: [0.51, 0.5], r: 20, pop: -1 },
];
const MEET = [0.475, 0.565]; // where the merging beads converge

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

function blit(sprite, x, y, w, h, alpha) {
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

// Position of a landed bead, a pure function of time: a fast two-frequency wander around its
// anchor. The two merging beads glide to the meet point while their wander fades out.
function beadPos(i, t) {
  const d = DROPS[i];
  const ax = d.to[0] * W;
  const ay = d.to[1] * H;
  let cx = ax;
  let cy = ay;
  let ampK = 1;
  if (i === 2 || i === 4) {
    const m = smooth((t - MERGE_FROM) / (MERGE_AT - MERGE_FROM));
    if (m > 0) {
      cx = lerp(ax, MEET[0] * W, m);
      cy = lerp(ay, MEET[1] * H, m);
      ampK = 1 - m;
    }
  }
  const age = Math.max(0, t - d.land);
  const jx = (Math.sin(age * (1.7 + i * 0.35) + i * 2.4) + 0.55 * Math.sin(age * (2.9 + i * 0.3) + i * 1.3)) * W * 0.052 * ampK;
  const jy = (Math.cos(age * (2.1 + i * 0.3) + i * 1.7) + 0.5 * Math.sin(age * 3.3 + i * 0.8)) * H * 0.045 * ampK;
  return [cx + jx, cy + jy];
}

function beadR(i, t, scl) {
  const base = DROPS[i].r * scl;
  if (i === 2 && t >= MERGE_AT) {
    const merged = Math.hypot(DROPS[2].r, DROPS[4].r) * 1.12 * scl;
    return lerp(base, merged, smooth((t - MERGE_AT) / 0.18));
  }
  return base;
}

function beadVisible(i, t) {
  const d = DROPS[i];
  if (t < d.land) return false;
  if (i === 4) return t < MERGE_AT;
  return t < d.pop;
}

// One steam puff: a held white core that blooms, drifts and rises, then fades.
function drawPuff(t, tp, px, py, baseR, scl, tau) {
  const age = t - tp;
  if (age <= 0 || age > tau + 0.4) return;
  for (let j = 0; j < 5; j++) {
    const ba = age - j * 0.08;
    if (ba <= 0) continue;
    const life = tau + j * 0.06;
    const size = (baseR * (0.9 + j * 0.3) + ba * (66 + j * 14)) * scl;
    const pxj = px + Math.sin(j * 2.1 + 1) * ba * 26 * scl + (j - 2) * 14 * scl;
    const pyj = py - ba * ba * (95 + j * 12) * scl - j * 9 * scl;
    const a = 0.9 * smooth(ba / 0.1) * (1 - smooth(ba / life));
    blit(puffSprite, pxj, pyj, size, size * 0.92, a);
  }
  if (age < 0.14) {
    ctx.strokeStyle = `rgba(240, 250, 255, ${(1 - age / 0.14) * 0.5})`;
    ctx.lineWidth = 2.5 * scl;
    ctx.beginPath();
    ctx.arc(px, py, (10 + age * 180) * scl, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render(t) {
  const scl = Math.max(0.55, H / 720);
  const rimL = H * (PAN_RIM + 0.045);
  const rimC = H * PAN_RIM;

  // Dark kitchen above the pan and the iron surface below its rim.
  const sky = ctx.createLinearGradient(0, 0, 0, rimL);
  sky.addColorStop(0, '#0b0a0a');
  sky.addColorStop(1, '#090808');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, rimL + 4);
  const breath = 0.55 + 0.1 * Math.sin(t * 0.8);
  blit(glowRed, W * 0.52, rimC + 40 * scl, W * 0.7, H * 0.26, breath * 0.65);
  const pan = ctx.createLinearGradient(0, rimC, 0, H);
  pan.addColorStop(0, '#261c15');
  pan.addColorStop(0.45, '#16100d');
  pan.addColorStop(1, '#0e0a09');
  ctx.fillStyle = pan;
  ctx.beginPath();
  ctx.moveTo(-60, rimL);
  ctx.bezierCurveTo(W * 0.25, rimC, W * 0.75, rimC, W + 60, rimL);
  ctx.lineTo(W + 60, H + 60);
  ctx.lineTo(-60, H + 60);
  ctx.closePath();
  ctx.fill();

  // Hammered dents catching the heat light.
  for (const d of dents) {
    const dx = d.x * W;
    const dy = d.y * H;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.beginPath();
    ctx.ellipse(dx, dy, d.r * scl, d.r * scl * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 120, 60, 0.1)';
    ctx.lineWidth = 1.5 * scl;
    ctx.beginPath();
    ctx.ellipse(dx, dy, d.r * scl, d.r * scl * 0.42, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // The heat glow of the plate, breathing slowly.
  blit(glowRed, W * 0.55, H * 0.6, W * 1.3, H * 0.85, 0.3);
  blit(glowRed, W * 0.55, H * 0.55, W * 0.52, H * 0.42, breath * 0.95);
  blit(glowRed, W * 0.5, H * 0.68, W * 0.95, H * 0.6, breath * 0.5);

  // Rim highlight and its hot inner line.
  ctx.strokeStyle = 'rgba(110, 88, 71, 0.55)';
  ctx.lineWidth = 3 * scl;
  ctx.beginPath();
  ctx.moveTo(-60, rimL);
  ctx.bezierCurveTo(W * 0.25, rimC, W * 0.75, rimC, W + 60, rimL);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 110, 50, 0.45)';
  ctx.lineWidth = 2.5 * scl;
  ctx.beginPath();
  ctx.moveTo(-60, rimL + 8 * scl);
  ctx.bezierCurveTo(W * 0.25, rimC + 8 * scl, W * 0.75, rimC + 8 * scl, W + 60, rimL + 8 * scl);
  ctx.stroke();

  // Landing rings, splash droplets and hiss steam.
  for (let i = 0; i < DROPS.length; i++) {
    const d = DROPS[i];
    const toX = d.to[0] * W;
    const toY = d.to[1] * H;
    const m = (t - d.land) / 0.55;
    if (m > 0 && m < 1) {
      ctx.strokeStyle = `rgba(240, 250, 255, ${0.8 * (1 - m)})`;
      ctx.lineWidth = 3 * scl;
      ctx.beginPath();
      ctx.ellipse(toX, toY + d.r * scl * 0.5, (12 + m * 62) * scl, (12 + m * 62) * scl * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const ang = -Math.PI * (0.2 + k * 0.15);
        const px = toX + Math.cos(ang) * m * 54 * scl;
        const py = toY + Math.sin(ang) * m * 44 * scl + 220 * scl * m * m;
        ctx.fillStyle = `rgba(235, 246, 252, ${(1 - m) * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 4 * scl, 0, Math.PI * 2);
        ctx.fill();
      }
      drawPuff(t, d.land, toX, toY - 6 * scl, 8, scl, PUFF_TAU * 0.55);
    }
    // A drop still falling: ball with a tail, accelerating under gravity.
    if (t >= d.spawn && t < d.land) {
      const u = (t - d.spawn) / (d.land - d.spawn);
      const fx = lerp(d.from[0] * W, toX, u);
      const fy = lerp(d.from[1] * H, toY, u * u);
      const fr = d.r * scl * 0.9;
      blit(beadSprite, fx, fy, fr * 2.2, fr * 2);
      ctx.fillStyle = 'rgba(235, 246, 252, 0.8)';
      ctx.beginPath();
      ctx.moveTo(fx - fr * 0.4, fy - fr * 0.8);
      ctx.lineTo(fx, fy - fr * 2.6);
      ctx.lineTo(fx + fr * 0.4, fy - fr * 0.8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Skittering beads: motion streak first, then the vapour cushion and the bead itself.
  let water = 0;
  for (let i = 0; i < DROPS.length; i++) {
    const d = DROPS[i];
    const falling = t >= d.spawn && t < d.land;
    const landed = beadVisible(i, t);
    if (falling || landed) water++;
    if (!landed) continue;
    const [x, y] = beadPos(i, t);
    const [mx, my] = beadPos(i, t - 0.3);
    const [nx, ny] = beadPos(i, t - 0.55);
    const r = beadR(i, t, scl);
    if (Math.hypot(x - mx, y - my) > 6) {
      // Speed bands: a bright comet tail with a fainter wake, plain at full size.
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(230, 244, 250, 0.45)';
      ctx.lineWidth = 3.5 * scl;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230, 244, 250, 0.18)';
      ctx.lineWidth = 2.5 * scl;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.lineTo(mx, my);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.6, r * 1.5, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    blit(beadSprite, x, y - r * 0.25, r * 2.3, r * 2.1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.5, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    // The vapour skin flickering at the rim of the bead.
    const fl = 0.25 + 0.15 * Math.sin(t * 13 + i * 2.2);
    ctx.strokeStyle = `rgba(240, 250, 255, ${fl})`;
    ctx.lineWidth = 2 * scl;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.25, r * 1.25, Math.PI * 1.15, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - r * 0.25, r * 1.35, Math.PI * 0.45, Math.PI * 0.75);
    ctx.stroke();
  }

  // The pops, ending in one big final puff; wisps rise from each.
  const popList = [];
  for (let i = 0; i < DROPS.length; i++) {
    if (DROPS[i].pop > 0) popList.push([i, DROPS[i].pop]);
  }
  for (const [i, tp] of popList) {
    const [px, py] = beadPos(i, tp);
    const baseR = beadR(i, tp, scl) * 1.7;
    drawPuff(t, tp, px, py, baseR, scl, i === 2 ? PUFF_TAU * 1.25 : PUFF_TAU);
    const wAge = t - tp;
    if (wAge > 0.25 && wAge < WISP_TAU + 0.6) {
      for (let j = 0; j < 4; j++) {
        const ba = wAge - 0.25 - j * 0.18;
        if (ba <= 0) continue;
        const size = (16 + j * 5 + ba * 30) * scl;
        const wx = px + Math.sin(j * 2.4 + 0.7) * ba * 22 * scl;
        const wy = py - (ba * 130 + j * 26) * scl;
        const a = 0.4 * smooth(ba / 0.12) * (1 - smooth(ba / WISP_TAU));
        blit(puffSprite, wx, wy, size, size * 1.15, a);
      }
    }
  }

  // Ambient wisps drifting above the rim so the hot plate never looks dead.
  for (let k = 0; k < 3; k++) {
    const cyc = (t * 0.22 + k * 0.37) % 1;
    const wx = W * (0.32 + k * 0.22) + Math.sin(t * 0.8 + k * 2) * 20 * scl;
    const wy = rimL - cyc * 160 * scl;
    blit(puffSprite, wx, wy, (40 + cyc * 60) * scl, (46 + cyc * 60) * scl, 0.2 * Math.sin(Math.PI * cyc));
  }

  // Loop fade.
  let cover = 0;
  if (t > 7.8) cover = smooth((t - 7.8) / 0.5);
  if (t < 0.25) cover = Math.max(cover, 1 - smooth(t / 0.25));
  if (cover > 0) {
    ctx.fillStyle = `rgba(10, 9, 9, ${cover})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Readouts from what is actually drawn.
  panChip.textContent = String(Math.round(PAN_TEMP + 5 * Math.sin(t * 0.55)));
  waterChip.textContent = String(water);
  phaseChip.textContent = t < 1.35 ? 'Landing' : t < 3.2 ? 'Skittering' : t < 5.4 ? 'Final puff' : 'Settling';
}

let tLatch = null;
let lastNow = null;

function frame(nowMs) {
  if (tLatch === null) tLatch = nowMs;
  if (lastNow === null) lastNow = nowMs;
  lastNow = nowMs;
  const t = ((nowMs - tLatch) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  tLatch = null;
  lastNow = null;
  requestAnimationFrame(frame);
});
