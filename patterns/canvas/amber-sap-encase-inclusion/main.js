/**
 * Amber time-lapse. Resin beads swell from a cut in the bark, a drop runs down a groove,
 * a fly walks the ridge and is sealed mid-stride, and over ages the mass hardens into gold
 * amber with the insect sharp inside and a honeyed backlight. The bark is pre-rendered once;
 * resin, fly and light are redrawn each frame as pure functions of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAD_START = 0.5; // seconds before the first resin swells
const BEAD_TIME = 2.2; // seconds the main drop takes to swell
const FLY_ENTER = 3.0; // seconds when the fly walks in
const FLY_CAUGHT = 4.6; // seconds when the resin grabs it mid-stride
const ENCASE_START = 5.4; // seconds when the resin film creeps over the fly
const GEM_START = 6.8; // seconds when hardening into amber begins
const GEM_TIME = 2.2; // seconds the honey deepens into gold
const FADE_START = 13.6; // seconds before the fade and restart
const FADE = 1.0;
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const LOOP = FADE_START + FADE;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageLabel = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

function makeSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const s = c.getContext('2d');
  const g = s.createRadialGradient(48, 48, 2, 48, 48, 47);
  g.addColorStop(0, `rgba(${rgb},0.8)`);
  g.addColorStop(0.45, `rgba(${rgb},0.28)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  s.fillStyle = g;
  s.fillRect(0, 0, 96, 96);
  return c;
}
const GLOW_SPRITE = makeSprite('255, 176, 84');
const SPARK_SPRITE = makeSprite('255, 236, 190');

const DRIPS = [{ at: 2.7 }, { at: 4.4 }];
const BEADS = [
  { fx: -0.62, fy: -0.18, r: 0.16, at: 0.7 },
  { fx: 0.66, fy: -0.1, r: 0.19, at: 1.0 },
  { fx: -0.42, fy: 0.3, r: 0.13, at: 1.3 },
  { fx: 0.36, fy: 0.34, r: 0.15, at: 1.6 },
];
const LEGS = [
  [0.26, -0.04], [0.2, 0.14], [0.06, 0.2], [-0.1, 0.18], [-0.24, 0.12], [-0.16, 0.22],
];
const bubbles = [];
for (let i = 0; i < 12; i++) bubbles.push({ fx: Math.sin(i * 91.7) * 0.6, fy: Math.sin(i * 47.3) * 0.5, r: 1.5 + (i % 3) * 1.3, ph: i * 1.7 });

let W = 1, H = 1, bark = null, vignette = null;

function paintBark() {
  bark = document.createElement('canvas');
  bark.width = canvas.width;
  bark.height = canvas.height;
  const b = bark.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1a10');
  g.addColorStop(0.5, '#221409');
  g.addColorStop(1, '#180e07');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  for (let k = 0; k < 9; k++) {
    const bx0 = W * (0.05 + 0.107 * k) + Math.sin(k * 3.1) * W * 0.015;
    const wid = H * (0.02 + ((k * 13) % 3) * 0.008);
    b.strokeStyle = 'rgba(14, 8, 4, 0.6)';
    b.lineWidth = wid;
    b.beginPath();
    for (let y = -10; y <= H + 10; y += 24) {
      const x = bx0 + Math.sin(y * 0.006 + k * 2.7) * W * 0.02;
      if (y === -10) b.moveTo(x, y); else b.lineTo(x, y);
    }
    b.stroke();
    b.strokeStyle = 'rgba(128, 86, 48, 0.35)';
    b.lineWidth = 2;
    b.beginPath();
    for (let y = -10; y <= H + 10; y += 24) {
      const x = bx0 + wid * 0.72 + Math.sin(y * 0.006 + k * 2.7) * W * 0.02;
      if (y === -10) b.moveTo(x, y); else b.lineTo(x, y);
    }
    b.stroke();
  }
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 16; i++) {
    b.fillStyle = 'rgba(96, 62, 34, 0.45)';
    b.beginPath();
    b.ellipse(rnd() * W, rnd() * H, 6 + rnd() * 14, 2 + rnd() * 3, rnd() * 0.6 - 0.3, 0, Math.PI * 2);
    b.fill();
  }
  b.fillStyle = 'rgba(10, 6, 3, 0.7)';
  for (let i = 3; i > 0; i--) {
    b.beginPath();
    b.ellipse(W * 0.2, H * 0.66, i * W * 0.014, i * W * 0.02, 0.3, 0, Math.PI * 2);
    b.fill();
  }
  b.save();
  b.translate(W * 0.64, H * 0.36);
  b.rotate(-0.15);
  b.fillStyle = '#0d0603';
  b.beginPath();
  b.ellipse(0, 0, W * 0.05, H * 0.012, 0, 0, Math.PI * 2);
  b.fill();
  b.strokeStyle = 'rgba(255, 226, 180, 0.4)';
  b.lineWidth = 1.5;
  b.beginPath();
  b.ellipse(0, -H * 0.004, W * 0.048, H * 0.011, 0, Math.PI * 1.1, Math.PI * 1.9);
  b.stroke();
  b.restore();
}

function blobPath(cx, cy, r, tail) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.bezierCurveTo(cx + r * 1.16, cy - r * 0.5, cx + r * 1.08, cy + r * 0.8, cx, cy + r + tail);
  ctx.bezierCurveTo(cx - r * 1.08, cy + r * 0.8, cx - r * 1.16, cy - r * 0.5, cx, cy - r);
  ctx.closePath();
}

function drawFly(x, y, s, walk, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06 + (walk ? Math.sin(t * 15) * 0.05 : 0));
  ctx.fillStyle = 'rgba(238, 231, 214, 0.3)';
  ctx.strokeStyle = 'rgba(255, 246, 228, 0.4)';
  ctx.lineWidth = 1;
  for (const wa of [-0.62, -0.98]) {
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, -s * 0.16, s * 0.4, s * 0.11, wa, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = '#150e08';
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  ctx.lineCap = 'round';
  LEGS.forEach(([lx, ly], i) => {
    const lift = walk ? Math.sin(t * 15 + i * 2.1) * 0.03 : 0;
    ctx.beginPath();
    ctx.moveTo(lx * s * 0.3, -s * 0.02);
    ctx.quadraticCurveTo(lx * s * 0.5, (ly + lift) * s * 0.4, lx * s, (ly + lift) * s);
    ctx.stroke();
  });
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#120b06';
  ctx.beginPath();
  ctx.ellipse(-s * 0.34, -s * 0.02, s * 0.3, s * 0.16, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.02, -s * 0.04, s * 0.22, s * 0.17, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.26, -s * 0.08, s * 0.11, s * 0.1, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 178, 0.4)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.moveTo(s * 0.34, -s * 0.12);
  ctx.lineTo(s * 0.52, -s * 0.26);
  ctx.moveTo(s * 0.32, -s * 0.1);
  ctx.lineTo(s * 0.46, -s * 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawDrips(t, cx, cy, R) {
  for (let i = 0; i < DRIPS.length; i++) {
    const age = t - DRIPS[i].at;
    const T = 2.4;
    if (age <= 0 || age > T) continue;
    const p = age / T;
    const gx = cx - R * 0.42;
    const dy = cy + R * 0.4 + p * p * H * 0.4;
    const dx = gx + Math.sin(dy * 0.02) * 5;
    ctx.globalAlpha = (1 - smooth((p - 0.8) / 0.2)) * 0.35;
    ctx.strokeStyle = 'rgba(232, 192, 110, 0.5)';
    ctx.lineWidth = Math.max(3, R * 0.05);
    ctx.beginPath();
    ctx.moveTo(gx, cy + R * 0.3);
    ctx.quadraticCurveTo((gx + dx) / 2, (cy + R * 0.3 + dy) / 2, dx, dy);
    ctx.stroke();
    ctx.globalAlpha = 1 - smooth((p - 0.85) / 0.15);
    ctx.fillStyle = '#e8bc63';
    ctx.beginPath();
    ctx.ellipse(dx, dy, R * 0.045, R * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 244, 214, 0.8)';
    ctx.beginPath();
    ctx.arc(dx - R * 0.012, dy - R * 0.018, Math.max(1, R * 0.012), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

let lastStage = '';

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const cx = W * 0.64;
  const cy = H * 0.36;
  const R = Math.min(W * 0.16, H * 0.3);
  const G = smooth((t - GEM_START) / GEM_TIME);
  const E = smooth((t - ENCASE_START) / 1.8);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bark, 0, 0, W, H);
  drawDrips(t, cx, cy, R);

  for (const b of BEADS) {
    const br = R * b.r * smooth((t - b.at) / 2.0);
    if (br <= 0.5) continue;
    const bxc = cx + b.fx * R;
    const byc = cy + b.fy * R;
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#e2b45c';
    ctx.beginPath();
    ctx.arc(bxc, byc, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(255, 246, 218, ${0.5 + 0.25 * Math.sin(t * 2.2 + b.at * 5)})`;
    ctx.beginPath();
    ctx.arc(bxc - br * 0.32, byc - br * 0.34, br * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  if (G > 0) {
    ctx.globalAlpha = 0.55 * G;
    ctx.drawImage(GLOW_SPRITE, cx + R * 0.3 - R * 2.2, cy + R * 0.4 - R * 2.2, R * 4.4, R * 4.4);
    ctx.globalAlpha = 1;
  }

  const r = R * (0.18 + 0.82 * smooth((t - BEAD_START) / BEAD_TIME));
  const tail = smooth((t - 2.2) / 2.4) * R * 0.85;
  const rr = r * (1 + 0.006 * Math.sin(t * 1.8));
  if (r > 1) {
    blobPath(cx, cy, rr, tail);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#e2b45c';
    ctx.fill();
    if (G > 0) {
      const g = ctx.createRadialGradient(cx + rr * 0.5, cy + rr * 0.45, rr * 0.12, cx, cy + tail * 0.3, rr * 1.75 + tail);
      g.addColorStop(0, '#ffedae');
      g.addColorStop(0.45, '#e2a431');
      g.addColorStop(1, '#7c4a0c');
      ctx.globalAlpha = G;
      blobPath(cx, cy, rr, tail);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (t >= FLY_ENTER) {
    const w = smooth((t - FLY_ENTER) / (FLY_CAUGHT - FLY_ENTER));
    const fx = cx - R * 3.1 + R * 2.75 * w;
    const fy = cy + R * 0.5;
    const tremble = t > FLY_CAUGHT ? Math.max(0, 1 - (t - FLY_CAUGHT) * 1.8) : 0;
    drawFly(fx + Math.sin(t * 26) * 1.6 * tremble, fy, H * 0.15, w < 1, t);
    if (E > 0 && r > 1) {
      ctx.globalAlpha = 0.26 * E;
      blobPath(cx, cy, rr, tail);
      ctx.fillStyle = '#e8c26a';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (G > 0 && r > 1) {
      ctx.globalAlpha = 0.14 * G;
      blobPath(cx, cy, rr, tail);
      ctx.fillStyle = '#eeb64a';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  if (r > 1) {
    blobPath(cx, cy, rr, tail);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = 'rgba(255, 236, 196, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const tw = 0.65 + 0.3 * Math.sin(t * 2.6);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath();
    ctx.ellipse(cx - rr * 0.38, cy - rr * 0.42, rr * 0.16, rr * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = tw * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx - rr * 0.14, cy - rr * 0.6, rr * 0.05, rr * 0.035, -0.5, 0, Math.PI * 2);
    ctx.fill();
    if (G > 0.05) {
      ctx.globalAlpha = 0.45 * G;
      ctx.drawImage(SPARK_SPRITE, cx + rr * 0.18 - rr * 0.5, cy + rr * 0.3 - rr * 0.5, rr, rr);
      const a0 = t * 2.2;
      ctx.globalAlpha = 0.32 * G;
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.8)';
      ctx.lineWidth = Math.max(1.5, rr * 0.02);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * 0.8, rr * 0.76, 0, a0, a0 + 0.9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 244, 206, 0.8)';
      for (const bub of bubbles) {
        ctx.globalAlpha = G * (0.3 + 0.3 * Math.sin(t * 1.7 + bub.ph));
        ctx.beginPath();
        ctx.arc(cx + bub.fx * rr * 0.68, cy + bub.fy * rr * 0.5 + tail * 0.2, bub.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  if (t > FADE_START) {
    ctx.fillStyle = `rgba(16, 9, 5, ${clamp01((t - FADE_START) / FADE) * 0.95})`;
    ctx.fillRect(0, 0, W, H);
  }
  const stage = t < 2.6 ? 'Beading · fresh resin at the cut' : t < FLY_CAUGHT ? 'Dripping · a fly walks the ridge' : t < GEM_START ? 'Caught · sealed mid-stride' : 'Amber · ages hardening to gold';
  if (stage !== lastStage) {
    stageLabel.textContent = stage;
    lastStage = stage;
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  vignette.addColorStop(0, 'rgba(8, 4, 2, 0)');
  vignette.addColorStop(1, 'rgba(8, 4, 2, 0.62)');
  paintBark();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
