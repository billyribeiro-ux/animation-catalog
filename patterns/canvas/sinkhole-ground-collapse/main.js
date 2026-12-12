/**
 * Sinkhole ground collapse. One scene clock drives every beat: a ring of cracks races out
 * through the asphalt, the centre plug slumps into a chalky limestone void, dust puffs and
 * settles, and the finished pothole holds with grit trickling down its walls while the fence
 * leans over what the ground swallowed. A pure time loop with no state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRACK_TIME = 2.8;  // seconds the crack ring takes to close
const SLUMP_TIME = 2.4;  // seconds the plug takes to fall into the void
const SETTLE_TIME = 1.6; // seconds of settling dust after the drop
const HOLD_TIME = 3.0;   // seconds the settled hole holds before the reset
const FADE_TIME = 0.8;   // seconds of fade at the loop point
const WARMUP = 1.3;      // seconds of collapse already done when the page opens
const HOLE_RX = 330;     // rim radius across, px at 720p design size
const HOLE_RY = 132;     // rim radius deep, squashed for perspective
const GRIT_COUNT = 90;   // flecks trickling down the walls once settled
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (v) => (v < 0.5 ? 4 * v * v * v : 1 - (2 - 2 * v) ** 3 / 2);
const LOOP = CRACK_TIME + SLUMP_TIME + SETTLE_TIME + HOLD_TIME + FADE_TIME;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1, h = 1, u = 1;
let cx = 0, cy = 0, rx = 0, ry = 0, horizon = 0;
let sky = null, asphalt = null, vignette = null, wallGrad = null, voidGrad = null, dustSprite = null;
const cracks = [], chunks = [], posts = [], stalls = [], ridgePts = [], grit = [], dusts = [];

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
  cx = w * 0.64; cy = h * 0.70; rx = HOLE_RX * u; ry = HOLE_RY * u;
  horizon = h * 0.22;

  sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  sky.addColorStop(0, '#4e4158'); sky.addColorStop(0.6, '#8a6572'); sky.addColorStop(1, '#e9bd92');
  asphalt = ctx.createLinearGradient(0, horizon, 0, h);
  asphalt.addColorStop(0, '#4b4551'); asphalt.addColorStop(0.45, '#3b3844'); asphalt.addColorStop(1, '#2d2b36');
  vignette = ctx.createRadialGradient(w * 0.5, h * 0.55, Math.min(w, h) * 0.35, w * 0.5, h * 0.55, Math.max(w, h) * 0.78);
  vignette.addColorStop(0, 'rgba(22,17,28,0)'); vignette.addColorStop(1, 'rgba(22,17,28,0.5)');
  wallGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry * 1.35);
  wallGrad.addColorStop(0, '#e9dfc9'); wallGrad.addColorStop(0.2, '#cfbf9f');
  wallGrad.addColorStop(0.42, '#a5906f'); wallGrad.addColorStop(0.66, '#6b5c49'); wallGrad.addColorStop(1, '#151019');
  voidGrad = ctx.createRadialGradient(cx, cy + ry * 0.55, rx * 0.1, cx, cy + ry * 0.55, rx * 1.15);
  voidGrad.addColorStop(0, 'rgba(10,8,14,0.92)'); voidGrad.addColorStop(1, 'rgba(10,8,14,0)');

  cracks.length = chunks.length = posts.length = stalls.length = ridgePts.length = grit.length = dusts.length = 0;
  seed = 11;
  for (let i = 0; i < 26; i++) {
    const main = i < 15;
    const a = (i / (main ? 15 : 26)) * TAU + rnd() * 0.3;
    const segs = main ? 5 + (i % 2) : 3;
    const len = main ? 1.05 + rnd() * 0.42 : 0.5 + rnd() * 0.32;
    const pts = [];
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const r = (1 + (len - 1) * f) * (1 + (rnd() - 0.5) * 0.1);
      pts.push([
        Math.cos(a) * rx * r + (rnd() - 0.5) * rx * 0.14 * f,
        Math.sin(a) * ry * r * 0.62 + (rnd() - 0.5) * ry * 0.22 * f,
      ]);
    }
    cracks.push(pts);
  }
  for (let i = 0; i < 26; i++) {
    chunks.push({ a: (i / 26) * TAU + rnd() * 0.18, r: 1 + rnd() * 0.12, s: 5 + rnd() * 10, spin: rnd() * TAU });
  }
  for (let i = 0; i < 18; i++) {
    posts.push({ x: w * (0.03 + 0.94 * (i / 17)) + (rnd() - 0.5) * 16, hgt: 32 + rnd() * 10, lean: (rnd() - 0.5) * 0.07 });
  }
  for (let i = 0; i < 7; i++) stalls.push(w * (0.04 + i * 0.16) + (rnd() - 0.5) * 36);
  for (let i = 0; i <= 24; i++) ridgePts.push([(i / 24) * w, horizon - 8 - rnd() * 18]);
  for (let i = 0; i < GRIT_COUNT; i++) grit.push({ a: rnd() * TAU, r0: 0.2 + rnd() * 0.72, sp: 0.45 + rnd() * 1.3, ph: rnd(), sz: 1 + rnd() * 2 });
  for (let i = 0; i < 12; i++) dusts.push({ at: 2.9 + rnd() * 2.4, a: rnd() * TAU, r: 0.5 + rnd() * 0.9, sz: 60 + rnd() * 130, life: 1.5 + rnd() * 1.1 });

  dustSprite = document.createElement('canvas');
  dustSprite.width = 64; dustSprite.height = 64;
  const g = dustSprite.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  rg.addColorStop(0, 'rgba(216,198,180,0.85)'); rg.addColorStop(1, 'rgba(216,198,180,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
}

function render(t) {
  const crackP = clamp01(t / CRACK_TIME);
  const slumpE = easeInOut(clamp01((t - CRACK_TIME) / SLUMP_TIME));
  const settleP = clamp01((t - CRACK_TIME - SLUMP_TIME) / SETTLE_TIME);
  const fadeOut = clamp01((t - (LOOP - FADE_TIME)) / FADE_TIME);
  const fadeIn = clamp01(1 - t / 0.35);
  const dip = Math.max(0, crackP - 0.55) * 22 * u + slumpE * 10 * u;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon + 2);
  ctx.beginPath(); ctx.moveTo(0, horizon + 2);
  for (const p of ridgePts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(w, horizon + 2); ctx.closePath();
  ctx.fillStyle = '#403648'; ctx.fill();
  ctx.fillStyle = asphalt; ctx.fillRect(0, horizon, w, h - horizon);

  // parking stall lines, converging toward the vanishing point
  ctx.strokeStyle = 'rgba(233,221,199,0.38)';
  ctx.lineWidth = Math.max(1.5, 3 * u);
  const vpx = w * 0.5;
  for (const sx of stalls) {
    ctx.beginPath(); ctx.moveTo(vpx + (sx - vpx) * 0.14, horizon); ctx.lineTo(sx, h); ctx.stroke();
  }

  // back fence: rails and posts, leaning in as the ground subsides
  const fenceY = horizon + 26 * u;
  ctx.strokeStyle = 'rgba(26,22,32,0.62)'; ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.beginPath();
  ctx.moveTo(0, fenceY - 17 * u); ctx.lineTo(w, fenceY - 19 * u);
  ctx.moveTo(0, fenceY - 8 * u); ctx.lineTo(w, fenceY - 9 * u);
  ctx.stroke();
  for (const p of posts) {
    const near = Math.exp(-(((p.x - cx) / (rx * 1.7)) ** 2));
    ctx.save();
    ctx.translate(p.x, fenceY);
    ctx.rotate(p.lean + slumpE * near * 0.4 * (p.x < cx ? -1 : 1));
    ctx.fillStyle = 'rgba(28,24,34,0.78)';
    ctx.fillRect(-2 * u, -p.hgt * u, 4 * u, p.hgt * u);
    ctx.restore();
  }

  // the surface sags and darkens before it breaks
  ctx.globalAlpha = Math.max(0, crackP - 0.4) * 0.3;
  ctx.fillStyle = '#181320';
  ctx.beginPath(); ctx.ellipse(cx, cy + dip, rx * 0.82, ry * 0.78, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;

  // the crack ring
  if (crackP > 0) {
    const lw = 1 + crackP * 3.2 * u;
    for (let i = 0; i < cracks.length; i++) {
      const local = clamp01(crackP * (1.3 + (i % 5) * 0.14) - (i % 4) * 0.05);
      if (local <= 0.02) continue;
      const pts = cracks[i];
      const upto = local * (pts.length - 1);
      const full = Math.floor(upto);
      ctx.beginPath();
      ctx.moveTo(cx + pts[0][0], cy + dip + pts[0][1]);
      for (let s = 1; s <= full; s++) ctx.lineTo(cx + pts[s][0], cy + dip + pts[s][1]);
      if (full < pts.length - 1) {
        const f = upto - full, a = pts[full], b = pts[full + 1];
        ctx.lineTo(cx + a[0] + (b[0] - a[0]) * f, cy + dip + a[1] + (b[1] - a[1]) * f);
      }
      ctx.lineWidth = lw;
      ctx.strokeStyle = '#14101b';
      ctx.stroke();
      ctx.lineWidth = lw * 0.5;
      ctx.strokeStyle = 'rgba(198,180,160,0.3)';
      ctx.stroke();
    }
  }

  // the void: strata walls, darkness below, and the plug going down
  if (slumpE > 0.001) {
    const open = rx * (0.9 + 0.1 * slumpE);
    const openY = ry * (0.9 + 0.1 * slumpE);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy + dip, open, openY, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = wallGrad;
    ctx.fillRect(cx - open, cy + dip - openY, open * 2, openY * 2.6);
    ctx.fillStyle = voidGrad;
    ctx.fillRect(cx - open, cy + dip - openY, open * 2, openY * 2.6);
    const plugA = slumpE < 0.78 ? 1 : 1 - (slumpE - 0.78) / 0.22;
    if (plugA > 0.03) {
      const plug = 1 - 0.5 * slumpE;
      const py = cy + dip + slumpE * openY * 1.6;
      ctx.globalAlpha = plugA;
      ctx.beginPath(); ctx.ellipse(cx, py, open * 0.62 * plug, openY * 0.62 * plug, 0, 0, TAU);
      ctx.fillStyle = '#31303a'; ctx.fill();
      ctx.strokeStyle = 'rgba(12,10,18,0.85)'; ctx.lineWidth = 1.6 * u;
      ctx.beginPath();
      ctx.moveTo(cx - open * 0.34 * plug, py + openY * 0.1);
      ctx.lineTo(cx + open * 0.2 * plug, py - openY * 0.14);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (settleP > 0) {
      ctx.fillStyle = 'rgba(240,230,208,0.8)';
      const fall = (t % 2.2) / 2.2;
      for (const g of grit) {
        const fy = (fall * g.sp + g.ph) % 1;
        const gy = cy + dip - openY * 0.35 + fy * openY * 1.75;
        if (gy < cy + dip + openY * 0.98) {
          ctx.globalAlpha = 0.65 * (1 - fy * 0.55) * Math.min(1, settleP * 2);
          ctx.fillRect(cx + Math.cos(g.a) * open * g.r0 * 0.8, gy, g.sz * u, g.sz * u * 1.7);
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // broken chalky rim
    ctx.globalAlpha = Math.min(1, (slumpE - 0.12) / 0.3);
    for (const c of chunks) {
      ctx.save();
      ctx.translate(cx + Math.cos(c.a) * rx * c.r, cy + dip + Math.sin(c.a) * ry * c.r * 0.9);
      ctx.rotate(c.spin);
      ctx.fillStyle = '#d9cdb6';
      ctx.fillRect(-c.s * u * 0.5, -c.s * u * 0.26, c.s * u, c.s * u * 0.52);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // dust bursts through the slump and the settle
  for (const d of dusts) {
    const age = t - d.at;
    if (age <= 0 || age > d.life) continue;
    const f = age / d.life;
    const spread = 0.35 + f * 0.9;
    const sz = d.sz * u * (0.5 + f);
    ctx.globalAlpha = 0.32 * (1 - f) * Math.min(1, age / 0.3);
    ctx.drawImage(dustSprite, cx + Math.cos(d.a) * rx * d.r * spread - sz / 2, cy + Math.sin(d.a) * ry * d.r * spread * 0.7 + 8 * u - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;

  // status chip
  const chipW = 250 * u, chipH = 40 * u, chipX = w * 0.06, chipY = h - chipH - 44 * u;
  ctx.fillStyle = 'rgba(24,20,30,0.78)';
  ctx.beginPath(); ctx.roundRect(chipX, chipY, chipW, chipH, 9 * u); ctx.fill();
  ctx.fillStyle = slumpE > 0.999 ? '#7fd08a' : '#e2834b';
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 4);
  ctx.beginPath(); ctx.arc(chipX + 20 * u, chipY + chipH / 2, 4.5 * u, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(242,232,218,0.92)';
  ctx.font = `500 ${Math.round(12.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const state = crackP < 0.999 ? 'CRACK RING' : slumpE < 0.999 ? 'PLUG SLUMP' : settleP < 0.999 ? 'SETTLING' : 'STABLE';
  ctx.fillText(`${state} · ${(slumpE * 31.4).toFixed(2)} m`, chipX + 36 * u, chipY + chipH / 2 + 1);

  ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  const fade = Math.max(fadeOut, fadeIn);
  if (fade > 0) { ctx.fillStyle = `rgba(45,38,52,${fade.toFixed(3)})`; ctx.fillRect(0, 0, w, h); }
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
