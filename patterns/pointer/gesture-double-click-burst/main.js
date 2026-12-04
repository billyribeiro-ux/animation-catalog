/**
 * Double-click celebration. A quick second click inside DOUBLE_MS of the first escalates a
 * small tap spark into a concentric starburst — rings, radial spokes, four-point stars —
 * and bumps the kudos counter with a +1 floater. Everything is drawn on one 2d canvas from
 * a single particle list whose entries carry their own birth time, so frames are a pure
 * function of the clock.
 */

const INK = '#221e17';
const CORAL = '#e0492f';
const GOLD = '#e8a13a';

// --- Tunables ---------------------------------------------------------------------------------
const DOUBLE_MS = 380; // max gap between clicks that counts as a double-click
const STAR_RINGS = 3; // concentric rings of the starburst
const SPOKES = 22; // radial spokes of the starburst
const STARS = 14; // four-point stars thrown outward
const DOTS = 18; // loose confetti dots
const TAP_RINGS = [
  { r1: 170, dur: 2.0, delay: 0, width: 4, color: INK, a: 0.6 },
  { r1: 110, dur: 1.8, delay: 0.55, width: 2.5, color: CORAL, a: 0.65 },
]; // the single-tap spark: heavy rings so it reads across two beats
const TAP_WASH = { r1: 92, dur: 0.9, a: 0.12 }; // filled coral wash under the tap rings
const MAX_PARTICLES = 320;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const badge = document.querySelector('[data-badge]');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let w = 1;
let h = 1;
let count = 128;
let lastClick = -1e4;
const particles = [];

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(hero);
layout();

function push(p) {
  if (particles.length >= MAX_PARTICLES) return;
  p.born = performance.now() / 1000;
  particles.push(p);
}

let litTimer = 0;

function flashBadge() {
  badge.classList.remove('lit');
  void badge.offsetWidth;
  badge.classList.add('lit');
  clearTimeout(litTimer);
  litTimer = setTimeout(() => badge.classList.remove('lit'), 1200);
}

function spawnTap(x, y) {
  push({ kind: 'wash', x, y, r0: 8, r1: TAP_WASH.r1, dur: TAP_WASH.dur, color: CORAL, a: TAP_WASH.a });
  for (const r of TAP_RINGS) {
    push({ kind: 'ring', x, y, r0: 12, r1: r.r1, dur: r.dur, delay: r.delay, width: r.width, color: r.color, a: r.a });
  }
  for (let i = 0; i < 6; i++) {
    push({ kind: 'spoke', x, y, ang: (i / 6) * Math.PI * 2 + 0.4, r0: 20, r1: 88 + Math.random() * 40, dur: 1.4, color: INK, a: 0.6 });
  }
  for (let i = 0; i < 14; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 110 + Math.random() * 160;
    push({ kind: 'dot', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40, dur: 2.4, r: 2.4 + Math.random() * 1.8, color: i % 2 ? CORAL : INK, a: 0.9, g: 60 });
  }
  flashBadge();
}

function spawnStar(x, y) {
  flashBadge();
  for (let i = 0; i < STAR_RINGS; i++) {
    push({ kind: 'ring', x, y, r0: 16, r1: 104 + i * 46, dur: 1.1, delay: i * 0.09, width: 2 - i * 0.4, color: i % 2 ? CORAL : INK, a: 0.6 - i * 0.12 });
  }
  for (let i = 0; i < SPOKES; i++) {
    push({ kind: 'spoke', x, y, ang: (i / SPOKES) * Math.PI * 2 + Math.random() * 0.12, r0: 26, r1: 118 + Math.random() * 52, dur: 0.85, color: INK, a: 0.6 });
  }
  for (let i = 0; i < STARS; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 180 + Math.random() * 240;
    push({ kind: 'star', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6, size: 6 + Math.random() * 6, dur: 1.5, color: i % 2 ? CORAL : GOLD, a: 0.95 });
  }
  for (let i = 0; i < DOTS; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 260;
    push({ kind: 'dot', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, dur: 1.6, r: 1.6 + Math.random() * 1.8, color: i % 3 ? INK : CORAL, a: 0.85, g: 110 });
  }
}

function floater(x, y) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = '+1';
  el.style.left = `${x}px`;
  el.style.top = `${y - 14}px`;
  hero.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

hero.addEventListener('click', (event) => {
  const r = hero.getBoundingClientRect();
  const x = event.clientX - r.left;
  const y = event.clientY - r.top;
  const now = performance.now();
  if (now - lastClick <= DOUBLE_MS) {
    lastClick = -1e4;
    if (!reduced) spawnStar(x, y);
    count += 1;
    countEl.textContent = String(count);
    countEl.classList.remove('pop');
    void countEl.offsetWidth;
    countEl.classList.add('pop');
    floater(x, y);
  } else {
    lastClick = now;
    if (!reduced) spawnTap(x, y);
  }
});

function drawStarShape(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * p.size * 0.38, Math.sin(a) * p.size * 0.38);
    ctx.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size);
  }
  ctx.stroke();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, t - last);
  last = now;
  ctx.clearRect(0, 0, w, h);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    const local = t - p.born - (p.delay || 0);
    if (local < 0) continue;
    const u = local / p.dur;
    if (u >= 1) {
      particles.splice(i, 1);
      continue;
    }
    const ease = 1 - Math.pow(1 - u, 3);
    ctx.globalAlpha = p.a * (1 - u);
    if (p.kind === 'wash') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * ease, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * ease, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'spoke') {
      const ri = 6 + p.r0 * ease;
      const ro = p.r0 + (p.r1 - p.r0) * ease;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.ang) * ri, p.y + Math.sin(p.ang) * ri);
      ctx.lineTo(p.x + Math.cos(p.ang) * ro, p.y + Math.sin(p.ang) * ro);
      ctx.stroke();
    } else if (p.kind === 'star') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy = p.vy * (1 - 1.6 * dt) + 60 * dt;
      p.rot += p.vr * dt;
      drawStarShape(p);
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
