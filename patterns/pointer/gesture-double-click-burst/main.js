/**
 * Double-click celebration. Every click sends a kudos: a full-frame burst of heavy rings,
 * radial spokes, four-point stars and confetti from the badge, and the big counter bumps
 * with a +1 floater. A quick second click inside DOUBLE_MS escalates into the mega
 * starburst — more of everything, thrown to the edges — worth +2. Everything is drawn on
 * one 2d canvas from a single particle list whose entries carry their own birth time, so
 * frames are a pure function of the clock.
 */

const INK = '#221e17';
const CORAL = '#e0492f';
const GOLD = '#e8a13a';

// --- Tunables ---------------------------------------------------------------------------------
const DOUBLE_MS = 380; // max gap between clicks that counts as a double-click
const TAP_RINGS = [
  { r1: 440, dur: 2.3, delay: 0, width: 7, color: INK, a: 0.7 },
  { r1: 310, dur: 2.0, delay: 0.12, width: 5, color: CORAL, a: 0.75 },
  { r1: 195, dur: 1.7, delay: 0.24, width: 3.5, color: GOLD, a: 0.85 },
]; // the single-tap celebration: heavy rings that sweep the frame
const TAP_WASH = { r1: 350, dur: 1.5, a: 0.16 }; // filled coral wash under the tap rings
const TAP_SPOKES = 14; // radial spokes of the tap burst
const TAP_STARS = 16; // four-point stars thrown by the tap burst
const TAP_DOTS = 20; // loose confetti dots of the tap burst
const MEGA_RINGS = 4; // concentric rings of the escalated starburst
const MEGA_SPOKES = 26; // radial spokes of the escalated starburst
const MEGA_STARS = 26; // four-point stars of the escalated starburst
const MEGA_DOTS = 30; // confetti dots of the escalated starburst
const MAX_PARTICLES = 340;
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

function flashBadge(ms) {
  badge.classList.remove('lit');
  void badge.offsetWidth;
  badge.classList.add('lit');
  clearTimeout(litTimer);
  litTimer = setTimeout(() => badge.classList.remove('lit'), ms);
}

function bumpCount(by, x, y, label) {
  count += by;
  countEl.textContent = String(count);
  countEl.classList.remove('pop');
  void countEl.offsetWidth;
  countEl.classList.add('pop');
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = label;
  el.style.left = `${x}px`;
  el.style.top = `${y - 26}px`;
  hero.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function burst(x, y, mega) {
  flashBadge(mega ? 1700 : 1400);
  const rings = mega
    ? Array.from({ length: MEGA_RINGS }, (_, i) => ({
        r1: 470 + i * 105,
        dur: 1.9 + i * 0.16,
        delay: i * 0.08,
        width: 8 - i * 1.2,
        color: i % 2 ? CORAL : INK,
        a: 0.75 - i * 0.1,
      }))
    : TAP_RINGS;
  const spokes = mega ? MEGA_SPOKES : TAP_SPOKES;
  const stars = mega ? MEGA_STARS : TAP_STARS;
  const dots = mega ? MEGA_DOTS : TAP_DOTS;
  const reach = mega ? 1.45 : 1;

  if (mega) {
    push({ kind: 'wash', x, y, r0: 10, r1: 520, dur: 1.7, color: CORAL, a: 0.2 });
  } else {
    push({ kind: 'wash', x, y, r0: 10, r1: TAP_WASH.r1, dur: TAP_WASH.dur, color: CORAL, a: TAP_WASH.a });
  }
  for (const r of rings) {
    push({ kind: 'ring', x, y, r0: 14, r1: r.r1, dur: r.dur, delay: r.delay, width: r.width, color: r.color, a: r.a });
  }
  for (let i = 0; i < spokes; i++) {
    push({
      kind: 'spoke',
      x,
      y,
      ang: (i / spokes) * Math.PI * 2 + Math.random() * 0.12,
      r0: 30,
      r1: (300 + Math.random() * 170) * reach,
      dur: mega ? 1.0 : 1.5,
      color: i % 4 === 0 ? CORAL : INK,
      a: 0.7,
      width: mega ? 4.5 : 3.5,
    });
  }
  for (let i = 0; i < stars; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = (260 + Math.random() * 360) * reach;
    push({
      kind: 'star',
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 7,
      size: (mega ? 20 : 18) + Math.random() * 14,
      dur: 2.4,
      color: i % 3 === 0 ? GOLD : i % 3 === 1 ? CORAL : INK,
      a: 0.95,
    });
  }
  for (let i = 0; i < dots; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = (150 + Math.random() * 330) * reach;
    push({
      kind: 'dot',
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 70,
      dur: 2.0,
      r: 2.6 + Math.random() * 2.4,
      color: i % 3 ? INK : CORAL,
      a: 0.9,
      g: 130,
    });
  }
}

hero.addEventListener('click', (event) => {
  const r = hero.getBoundingClientRect();
  const x = event.clientX - r.left;
  const y = event.clientY - r.top;
  const now = performance.now();
  if (reduced) return;
  if (now - lastClick <= DOUBLE_MS) {
    lastClick = -1e4;
    burst(x, y, true);
    bumpCount(2, x, y, '+2');
  } else {
    lastClick = now;
    burst(x, y, false);
    bumpCount(1, x, y, '+1');
  }
});

function drawStarShape(p, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * p.size * 0.36, Math.sin(a) * p.size * 0.36);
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
    ctx.globalAlpha = p.a * (p.kind === 'star' ? Math.min(1, (1 - u) * 4) : 1 - u);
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
      const ri = 10 + p.r0 * ease;
      const ro = p.r0 + (p.r1 - p.r0) * ease;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.width || 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.ang) * ri, p.y + Math.sin(p.ang) * ri);
      ctx.lineTo(p.x + Math.cos(p.ang) * ro, p.y + Math.sin(p.ang) * ro);
      ctx.stroke();
    } else if (p.kind === 'star') {
      const ex = (1 - Math.exp(-0.7 * local)) / 0.7;
      drawStarShape(
        p,
        p.x + p.vx * ex,
        p.y + p.vy * ex + (55 / 0.7) * (local - ex),
        p.rot + p.vr * local
      );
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
