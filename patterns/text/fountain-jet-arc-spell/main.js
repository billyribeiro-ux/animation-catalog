/**
 * Fountain jet arc spell. Five nozzles on a night quay fire in order; each backlit parabola
 * is one stroke, and where its water lands a letter of the headline ignites, until the whole
 * word burns over the harbour and reflects in the water. Wall-clock driven loop: every frame
 * is a pure function of t (seconds), so captures land where they plan to. The millisecond
 * rAF clock is divided by 1000 exactly once, where t is made.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8; // seconds per full cycle
const FIRST_LAUNCH = 0.55; // seconds of still nozzles before the first jet fires
const JET_GAP = 0.18; // seconds between successive jets
const FLIGHT_S = 0.62; // seconds of one arc's flight
const IGN_S = 0.3; // seconds for a landed letter to reach full glow
const HOLD_UNTIL = 6.3; // seconds into the cycle when the word starts to fade
const FADE_S = 1.0; // seconds the fade takes
const WORD = 'LIGHT';
const NOZZLE_SPREAD = 48; // px a nozzle sits off its letter, so each arc leans visibly
const DROPLET_MAX = 240; // droplets in the air at once
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const litOut = document.querySelector('[data-lit]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, fontPx = 100, baseY = 0, letterTop = 0, nozzleY = 0, horizonY = 0, apexY = 0;
let centres = [], adv = [];
let moon = { x: 0, y: 0, r: 10 };
let stars = [], shimmer = [], buildings = [], windows = [];

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fontPx = Math.round(H * 0.185);
  ctx.font = `900 ${fontPx}px "Mona Sans","Inter",sans-serif`;
  baseY = Math.round(H * 0.52);
  const spacing = 0.04 * fontPx;
  adv = [...WORD].map((ch) => ctx.measureText(ch).width);
  const total = adv.reduce((a, b) => a + b, 0) + spacing * (WORD.length - 1);
  let x = W * 0.575 - total / 2;
  centres = [];
  for (let i = 0; i < WORD.length; i++) {
    centres.push(x + adv[i] / 2);
    x += adv[i] + spacing;
  }
  nozzleY = H * 0.885;
  horizonY = H * 0.62;
  apexY = H * 0.2;
  letterTop = baseY - fontPx * 0.74;
  moon = { x: W * 0.85, y: H * 0.16, r: Math.round(H * 0.036) };
  stars = [];
  for (let i = 0; i < 85; i++) {
    stars.push({ x: rnd() * W, y: rnd() * horizonY * 0.92, r: 0.6 + rnd() * 1.1, ph: rnd() * 6.28, sp: 0.4 + rnd() * 1.2 });
  }
  shimmer = [];
  for (let i = 0; i < 64; i++) {
    shimmer.push({ y: horizonY + 8 + rnd() * (H - horizonY - 30), x: rnd() * W, len: 30 + rnd() * 120, ph: rnd() * 6.28 });
  }
  buildings = [];
  let bx = -20;
  while (bx < W + 40) {
    const bw = 50 + rnd() * 110;
    const bh = 24 + rnd() * 84;
    buildings.push({ x: bx, w: bw, h: bh });
    bx += bw + 4 + rnd() * 26;
  }
  windows = [];
  for (const b of buildings) {
    const n = Math.floor((b.w * b.h) / 2600);
    for (let i = 0; i < n; i++) {
      windows.push({ x: b.x + 6 + rnd() * (b.w - 12), y: horizonY - b.h + 6 + rnd() * (b.h - 12) });
    }
  }
}

const launch = (i) => FIRST_LAUNCH + i * JET_GAP;
const land = (i) => launch(i) + FLIGHT_S;
const jetF = (i, t) => (t - launch(i)) / FLIGHT_S;
const glowOf = (i, t) => {
  const r = clamp((t - land(i)) / IGN_S, 0, 1);
  return 1 - (1 - r) ** 3;
};

function arcGeom(i) {
  const lx = centres[i];
  const nx = lx + (i - (WORD.length - 1) / 2) * NOZZLE_SPREAD;
  const S = { x: nx, y: nozzleY - 14 };
  const E = { x: lx, y: letterTop + 6 };
  const tS = 0.72;
  const Cy = (apexY - (1 - tS) * (1 - tS) * S.y - tS * tS * E.y) / (2 * (1 - tS) * tS);
  return { S, E, C: { x: (S.x + E.x) / 2, y: Cy } };
}
const qPoint = (g, t) => {
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  return { x: a * g.S.x + b * g.C.x + c * g.E.x, y: a * g.S.y + b * g.C.y + c * g.E.y };
};
const qTangent = (g, t) => {
  const dx = 2 * (1 - t) * (g.C.x - g.S.x) + 2 * t * (g.E.x - g.C.x);
  const dy = 2 * (1 - t) * (g.C.y - g.S.y) + 2 * t * (g.E.y - g.C.y);
  const m = Math.hypot(dx, dy) || 1;
  return { x: dx / m, y: dy / m };
};

const droplets = [];

function draw(t, dt) {
  ctx.clearRect(0, 0, W, H);

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#030609');
  sky.addColorStop(1, '#0b1a29');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);
  for (const s of stars) {
    const a = 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    ctx.fillStyle = `rgba(214,232,255,${a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  const halo = ctx.createRadialGradient(moon.x, moon.y, 0, moon.x, moon.y, moon.r * 4.4);
  halo.addColorStop(0, 'rgba(190,215,250,0.4)');
  halo.addColorStop(1, 'rgba(190,215,250,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moon.x - moon.r * 4.4, moon.y - moon.r * 4.4, moon.r * 8.8, moon.r * 8.8);
  ctx.fillStyle = '#e6eef7';
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(178,198,220,0.6)';
  ctx.beginPath();
  ctx.arc(moon.x - moon.r * 0.3, moon.y - moon.r * 0.2, moon.r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(moon.x + moon.r * 0.25, moon.y + moon.r * 0.3, moon.r * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // skyline
  for (const b of buildings) {
    ctx.fillStyle = '#081120';
    ctx.fillRect(b.x, horizonY - b.h, b.w, b.h);
  }
  ctx.fillStyle = 'rgba(244,184,96,0.75)';
  for (const w of windows) ctx.fillRect(w.x, w.y, 2, 2.4);

  // water
  const water = ctx.createLinearGradient(0, horizonY, 0, H);
  water.addColorStop(0, '#0a1826');
  water.addColorStop(1, '#030910');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, W, H - horizonY);
  for (const s of shimmer) {
    const a = 0.04 + 0.055 * (0.5 + 0.5 * Math.sin(t * 0.7 + s.ph));
    ctx.fillStyle = `rgba(140,190,230,${a})`;
    ctx.fillRect(s.x + Math.sin(t * 0.4 + s.ph) * 9, s.y, s.len, 1.3);
  }
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = `rgba(200,225,255,${0.12 - k * 0.016})`;
    ctx.fillRect(moon.x - (26 - k * 3) + Math.sin(t * 0.8 + k) * 5, horizonY + 10 + k * 20, 52 - k * 6, 2.6);
  }

  const wordFade = t < HOLD_UNTIL ? 1 : clamp(1 - (t - HOLD_UNTIL) / FADE_S, 0, 1);
  const gl = [];
  for (let i = 0; i < WORD.length; i++) {
    const flick = 0.92 + 0.08 * Math.sin(t * 2.3 + i * 1.7);
    gl.push(glowOf(i, t) * wordFade * flick);
  }

  // letter reflections in the water
  for (let i = 0; i < WORD.length; i++) {
    const I = gl[i];
    if (I <= 0.02) continue;
    const rw = adv[i] * 0.6;
    const g = ctx.createLinearGradient(0, horizonY + 2, 0, horizonY + 2 + H * 0.2);
    g.addColorStop(0, `rgba(140,215,255,${0.12 * I})`);
    g.addColorStop(1, 'rgba(140,215,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(centres[i] - rw / 2 + Math.sin(t * 1.3 + i) * 3, horizonY + 2, rw, H * 0.2);
  }

  // pier and nozzles
  ctx.fillStyle = '#04080e';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  ctx.strokeStyle = 'rgba(150,200,240,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.9);
  ctx.lineTo(W, H * 0.9);
  ctx.stroke();
  for (let i = 0; i < WORD.length; i++) {
    const nx = centres[i] + (i - (WORD.length - 1) / 2) * NOZZLE_SPREAD;
    ctx.fillStyle = '#0e1822';
    ctx.strokeStyle = 'rgba(150,200,240,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(nx - 17, H * 0.9 - 21, 34, 21, 3);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(nx, H * 0.9 - 21);
    ctx.rotate((i - (WORD.length - 1) / 2) * 0.05);
    ctx.fillStyle = '#13222f';
    ctx.fillRect(-3.5, -15, 7, 15);
    ctx.restore();
    // the lamp that backlights the arc, always lit
    ctx.save();
    ctx.shadowColor = 'rgba(255,180,80,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffc36b';
    ctx.beginPath();
    ctx.arc(nx - 14, H * 0.9 - 9, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // muzzle flash while the jet is young
    const f = jetF(i, t);
    if (f > 0 && f < 1) {
      const g = ctx.createRadialGradient(nx, H * 0.9 - 24, 0, nx, H * 0.9 - 24, 26);
      g.addColorStop(0, `rgba(190,230,255,${0.85 * (1 - f)})`);
      g.addColorStop(1, 'rgba(190,230,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(nx - 26, H * 0.9 - 50, 52, 52);
    }
  }

  // the arcs themselves
  for (let i = 0; i < WORD.length; i++) {
    const f = jetF(i, t);
    const alpha = f <= 0 ? 0 : f < 1 ? 1 : clamp(1 - (t - land(i)) / 0.55, 0, 1);
    if (alpha <= 0.01) continue;
    const g = arcGeom(i);
    const endT = Math.min(f, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(185,232,255,${0.9 * alpha})`;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.shadowColor = `rgba(110,205,255,${0.8 * alpha})`;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const p = qPoint(g, endT * (k / 40));
      if (k === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    const hp = qPoint(g, endT);
    ctx.fillStyle = `rgba(240,252,255,${0.9 * alpha})`;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // splash ring where the water lands as a letter
    const a = t - land(i);
    if (a > 0 && a < 0.42) {
      const r = 5 + a * 70;
      ctx.strokeStyle = `rgba(170,225,255,${(1 - a / 0.42) * 0.5 * wordFade})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(centres[i], letterTop + 8, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // the glowing word
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 ${fontPx}px "Mona Sans","Inter",sans-serif`;
  for (let i = 0; i < WORD.length; i++) {
    const I = gl[i];
    if (I <= 0.01) continue;
    ctx.shadowColor = `rgba(110,205,255,${0.9 * I})`;
    ctx.shadowBlur = 8 + 30 * I;
    ctx.fillStyle = `rgba(216,242,255,${0.22 + 0.72 * I})`;
    ctx.fillText(WORD[i], centres[i], baseY);
    ctx.shadowBlur = 8;
    ctx.fillStyle = `rgba(255,255,255,${0.8 * I})`;
    ctx.fillText(WORD[i], centres[i], baseY);
  }
  ctx.restore();

  // droplets shaking loose along the flanks
  for (let i = 0; i < WORD.length; i++) {
    const f = jetF(i, t);
    const fading = t > land(i) ? clamp(1 - (t - land(i)) / 0.55, 0, 1) : 1;
    if (f > 0.12 && f < 1.8 && t < 3.2 && fading > 0.05 && droplets.length < DROPLET_MAX) {
      const g = arcGeom(i);
      for (let k = 0; k < 2; k++) {
        const u = 0.4 + rnd() * 0.55;
        const p = qPoint(g, Math.min(u, Math.max(f, 0.45)));
        const d = qTangent(g, u);
        const sp = 90 + rnd() * 150;
        droplets.push({ x: p.x, y: p.y, vx: d.x * sp, vy: d.y * sp, life: 0.5 + rnd() * 0.6 });
      }
    }
  }
  for (let k = droplets.length - 1; k >= 0; k--) {
    const d = droplets[k];
    d.life -= dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 430 * dt;
    if (d.life <= 0 || d.y > H * 0.87) {
      droplets.splice(k, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(170,222,255,${clamp(d.life, 0, 1) * 0.75})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.02, d.y - d.vy * 0.02);
    ctx.stroke();
  }

  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

let prev = performance.now();
const t0 = prev;
let lastLit = -1;
function frame(now) {
  const dt = clamp((now - prev) / 1000, 0, 0.12);
  prev = now;
  const t = ((now - t0) / 1000) % LOOP;
  draw(t, dt);
  let fired = 0;
  for (let i = 0; i < WORD.length; i++) if (t >= launch(i)) fired++;
  if (fired !== lastLit) {
    litOut.textContent = String(fired);
    lastLit = fired;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
layout();
