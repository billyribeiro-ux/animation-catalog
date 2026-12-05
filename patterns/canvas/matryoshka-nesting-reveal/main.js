/**
 * Matryoshka nesting reveal. Each painted doll hinges at the waist: the lid lifts, the
 * smaller sister inside rises through the rim, hops down to stand beside her, and opens in
 * her turn, down to a pea-sized golden seed inside the tiniest shell — then the sisters hop
 * back in reverse order and every lid closes home. A pure function of the clock, looping.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.0;          // seconds for the full open, seed and re-nest cycle
const OPEN = [0.7, 1.44, 2.18]; // when each big shell's lid starts to lift
const OPEN_DUR = 0.42;     // seconds for a lid to swing open
const TINY_OPEN = 2.92;    // when the tiniest shell opens onto the seed
const SEED_AT = 3.34;      // when the seed is first revealed
const NEST = [5.2, 6.3, 7.4]; // hop-back start for the tiny sister, then middle, then second
const HOP_DUR = 0.46;      // seconds for a sister to hop back to her parent
const SINK = 0.22;         // seconds to sink into the parent's cavity
const CLOSE_DUR = 0.34;    // seconds for a lid to close
const TILT = -0.55;        // lid opening angle, radians
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBack = (t) => {
  const c1 = 1.2, c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

const H = [400, 290, 212, 150];
const COLS = [
  { body: '#a52a2e', dark: '#70181c', scarf: '#8d2026', apron: '#f2e3c7', ros: '#d9a431' },
  { body: '#2a7f74', dark: '#195349', scarf: '#256c63', apron: '#f2e3c7', ros: '#cf4a22' },
  { body: '#d9a431', dark: '#96701a', scarf: '#c08f24', apron: '#f7ecd6', ros: '#a52a2e' },
  { body: '#7d4a6f', dark: '#523040', scarf: '#6d3f61', apron: '#f2e3c7', ros: '#2a7f74' },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const G = {};
let glowGold = null;
const paths = [];

function makeGlow() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(250,214,120,0.9)');
  gr.addColorStop(1, 'rgba(250,214,120,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return c;
}

function dollPath(h) {
  const wb = 0.36 * h;
  const p = new Path2D();
  p.moveTo(-wb * 0.62, 0);
  p.bezierCurveTo(-wb * 1.06, -h * 0.05, -wb * 1.1, -h * 0.3, -h * 0.15, -h * 0.615);
  p.arc(0, -h * 0.745, h * 0.19, rad(139), rad(401), false);
  p.bezierCurveTo(wb * 1.1, -h * 0.3, wb * 1.06, -h * 0.05, wb * 0.62, 0);
  p.quadraticCurveTo(0, h * 0.05, -wb * 0.62, 0);
  p.closePath();
  return p;
}

function rad(d) {
  return (d * Math.PI) / 180;
}

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = Math.min(1.5, Math.max(0.62, Math.min(w / 1280, h / 720)));
  G.w = w;
  G.h = h;
  G.u = u;
  G.ground = h * 0.84;
  paths.length = 0;
  for (let k = 0; k < 4; k++) paths.push(dollPath(H[k] * u));
  const X = [w * 0.52];
  for (let k = 0; k < 3; k++) {
    X.push(X[k] + 0.36 * H[k] * u * 0.62 + 0.36 * H[k + 1] * u * 0.62 + 16 * u);
  }
  G.X = X;
}

function drawShadow(k, x, alpha) {
  const h = H[k] * G.u;
  ctx.fillStyle = `rgba(90,62,30,${0.16 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, G.ground + 7 * G.u, 0.36 * h * 1.35, 9 * G.u, 0, 0, TAU);
  ctx.fill();
}

// body fill + soft highlight + apron, all clipped to one half of the doll
function paintBody(k, above) {
  const h = H[k] * G.u;
  const wb = 0.36 * h;
  const col = COLS[k];
  ctx.save();
  ctx.beginPath();
  if (above) ctx.rect(-wb * 1.5, -h * 1.35, wb * 3, h * 1.35 - 0.52 * h);
  else ctx.rect(-wb * 1.5, -0.52 * h, wb * 3, 0.52 * h + h * 0.1);
  ctx.clip();
  ctx.fillStyle = col.body;
  ctx.fill(paths[k]);
  ctx.beginPath();
  ctx.arc(-wb * 0.42, -h * 0.34, wb * 0.72, 0, TAU);
  ctx.fillStyle = 'rgba(255,244,220,0.14)';
  ctx.fill();
  drawApron(k);
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 2.5 * G.u;
  ctx.stroke(paths[k]);
  ctx.restore();
}

function drawApron(k) {
  const h = H[k] * G.u;
  const col = COLS[k];
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.27, h * 0.185, h * 0.155, 0, 0, TAU);
  ctx.fillStyle = col.apron;
  ctx.fill();
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 1.4 * G.u;
  ctx.stroke();
  ctx.fillStyle = col.ros;
  for (let i = 0; i < 6; i++) {
    const a = rad(i * 60);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * h * 0.07, -h * 0.27 + Math.sin(a) * h * 0.07, h * 0.022, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, -h * 0.27, h * 0.026, 0, TAU);
  ctx.fillStyle = '#e8c25a';
  ctx.fill();
  ctx.stroke();
}

function drawFace(k) {
  const h = H[k] * G.u;
  const col = COLS[k];
  ctx.beginPath();
  ctx.arc(0, -h * 0.745, h * 0.192, 0, TAU);
  ctx.fillStyle = col.scarf;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.715, h * 0.108, h * 0.122, 0, 0, TAU);
  ctx.fillStyle = '#f3dabd';
  ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath();
  ctx.arc(-h * 0.042, -h * 0.735, h * 0.0135, 0, TAU);
  ctx.arc(h * 0.042, -h * 0.735, h * 0.0135, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,86,70,0.35)';
  ctx.beginPath();
  ctx.arc(-h * 0.075, -h * 0.695, h * 0.026, 0, TAU);
  ctx.arc(h * 0.075, -h * 0.695, h * 0.026, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#8c3a2c';
  ctx.lineWidth = 1.6 * G.u;
  ctx.beginPath();
  ctx.arc(0, -h * 0.672, h * 0.024, rad(25), rad(155));
  ctx.stroke();
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 2 * G.u;
  ctx.beginPath();
  ctx.arc(0, -h * 0.745, h * 0.192, rad(30), rad(150));
  ctx.stroke();
}

function drawLowerShell(k, x, withCavity) {
  const h = H[k] * G.u;
  ctx.save();
  ctx.translate(x, G.ground);
  paintBody(k, false);
  if (withCavity) {
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, h * 0.252, h * 0.048, 0, 0, TAU);
    ctx.fillStyle = '#39100c';
    ctx.fill();
  }
  ctx.restore();
}

function drawWallOverlay(k, x) {
  ctx.save();
  ctx.translate(x, G.ground);
  paintBody(k, false);
  ctx.restore();
}

function drawCavity(k, x) {
  const h = H[k] * G.u;
  ctx.save();
  ctx.translate(x, G.ground);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.52, h * 0.252, h * 0.048, 0, 0, TAU);
  ctx.fillStyle = '#39100c';
  ctx.fill();
  ctx.restore();
}

function drawTopShell(k, x, tilt) {
  const h = H[k] * G.u;
  ctx.save();
  ctx.translate(x, G.ground);
  ctx.translate(h * 0.16, -h * 0.52);
  ctx.rotate(tilt);
  ctx.translate(-h * 0.16, h * 0.52);
  paintBody(k, true);
  drawFace(k);
  ctx.restore();
}

function drawWholeClosed(k, x, y, withShadow) {
  if (withShadow) drawShadow(k, x, 1);
  const col = COLS[k];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col.body;
  ctx.fill(paths[k]);
  const h = H[k] * G.u;
  const wb = 0.36 * h;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-wb * 1.5, -h * 1.35, wb * 3, h * 1.45);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(-wb * 0.42, -h * 0.34, wb * 0.72, 0, TAU);
  ctx.fillStyle = 'rgba(255,244,220,0.14)';
  ctx.fill();
  ctx.restore();
  drawApron(k);
  drawFace(k);
  ctx.strokeStyle = col.dark;
  ctx.lineWidth = 2.5 * G.u;
  ctx.stroke(paths[k]);
  ctx.beginPath();
  ctx.moveTo(-h * 0.25, -h * 0.52);
  ctx.lineTo(h * 0.25, -h * 0.52);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5 * G.u;
  ctx.stroke();
  ctx.restore();
}

function drawSeed(t) {
  const x = G.X[3];
  const h = H[3] * G.u;
  const y = G.ground - h * 0.52 - 3 * G.u;
  const breathe = 0.55 + 0.25 * Math.sin(t * 3);
  ctx.globalAlpha = breathe;
  ctx.drawImage(glowGold, x - 34 * G.u, y - 34 * G.u, 68 * G.u, 68 * G.u);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, 13 * G.u, 0, TAU);
  ctx.fillStyle = '#e9b94c';
  ctx.fill();
  ctx.strokeStyle = '#7c5e1a';
  ctx.lineWidth = 1.5 * G.u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 4 * G.u, y - 4 * G.u, 3.4 * G.u, 0, TAU);
  ctx.fillStyle = '#fbe9b0';
  ctx.fill();
  const gp = clamp01((t - SEED_AT) / 0.9);
  if (gp > 0 && gp < 1) {
    ctx.globalAlpha = 0.8 * (1 - gp);
    ctx.strokeStyle = '#f2cf6e';
    ctx.lineWidth = 2.5 * G.u;
    ctx.beginPath();
    ctx.arc(x, y, (13 + 52 * gp) * G.u, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function openTilt(k, t) {
  let a = 0;
  if (k < 3) {
    const o = (t - OPEN[k]) / OPEN_DUR;
    if (o > 0) a = TILT * easeOutBack(clamp01(o));
    const cs = NEST[2 - k] + HOP_DUR + SINK;
    const c = (t - cs) / CLOSE_DUR;
    if (c > 0) a *= 1 - easeInOutCubic(clamp01(c));
  } else {
    const o = (t - TINY_OPEN) / OPEN_DUR;
    if (o > 0) a = TILT * easeOutBack(clamp01(o));
    const c = (t - (NEST[0] - 0.35)) / 0.34;
    if (c > 0) a *= 1 - easeInOutCubic(clamp01(c));
  }
  return a;
}

function childState(c, t) {
  const emStart = OPEN[c - 1] + 0.1;
  const emEnd = emStart + 0.55;
  const nb = NEST[3 - c];
  if (t >= emStart && t < emEnd) {
    return { phase: 'emerging', e: (t - emStart) / 0.55 };
  }
  if (t >= nb && t < nb + HOP_DUR + SINK) {
    const q1 = (t - nb) / HOP_DUR;
    const e = q1 < 1 ? 1 - 0.55 * easeInOutCubic(q1) : 0.45 * (1 - easeInOutCubic(clamp01((t - nb - HOP_DUR) / SINK)));
    return { phase: 'nesting', e };
  }
  if (t >= emEnd && t < nb) return { phase: 'standing', e: 1 };
  return { phase: 'hidden', e: 0 };
}

function childPose(c, e) {
  const p = c - 1;
  const u = G.u;
  const waistY = G.ground - 0.52 * H[p] * u;
  const yTop = waistY - 0.3 * H[c] * u;
  if (e >= 1) return { x: G.X[c], y: G.ground };
  if (e > 0.45) {
    const raw = (e - 0.45) / 0.55;
    const q = easeInOutCubic(raw);
    return {
      x: lerp(G.X[p], G.X[c], q),
      y: lerp(yTop, G.ground, q) - Math.sin(raw * Math.PI) * 0.2 * H[c] * u,
    };
  }
  const r = easeOutCubic(e / 0.45);
  return { x: G.X[p], y: lerp(waistY + H[c] * u, yTop, r) };
}

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, G.w, G.h);
  // ground line
  ctx.strokeStyle = 'rgba(120,90,50,0.28)';
  ctx.lineWidth = 1.5 * G.u;
  ctx.beginPath();
  ctx.moveTo(G.X[0] - 200 * G.u, G.ground + 8 * G.u);
  ctx.lineTo(Math.min(G.w - 40 * G.u, G.X[3] + 140 * G.u), G.ground + 8 * G.u);
  ctx.stroke();

  const st = [null, childState(1, t), childState(2, t), childState(3, t)];
  for (let k = 0; k < 4; k++) {
    const s = st[k];
    if (s && (s.phase === 'emerging' || s.phase === 'nesting')) continue;
    const tilt = openTilt(k, t);
    const open = Math.abs(tilt) > 0.012;
    drawShadow(k, G.X[k], 1);
    drawLowerShell(k, G.X[k], open);
    const c = k + 1;
    const cs = c <= 3 ? st[c] : null;
    const busy = cs && (cs.phase === 'emerging' || cs.phase === 'nesting');
    if (busy && cs.e <= 0.45) {
      const pose = childPose(c, cs.e);
      drawWholeClosed(c, pose.x, pose.y, false);
    }
    if (open) {
      drawWallOverlay(k, G.X[k]);
      drawCavity(k, G.X[k]);
      if (k === 3) drawSeed(t);
    }
    drawTopShell(k, G.X[k], tilt);
    if (busy && cs.e > 0.45) {
      const pose = childPose(c, cs.e);
      drawShadow(c, pose.x, 1 - (G.ground - pose.y) / (H[c] * G.u) * 0.5);
      drawWholeClosed(c, pose.x, pose.y, false);
    }
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

glowGold = makeGlow();
layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
