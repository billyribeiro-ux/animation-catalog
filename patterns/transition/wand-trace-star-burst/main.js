/**
 * Wand trace star burst transition.
 *
 * Clicking the wand sends a flying wand along a pentagram path across the stage. It leaves
 * a glowing golden trail with live glitter shedding off the tip; when the sigil closes,
 * the star bursts into a glitter fall while the old view sinks away and the next view
 * rises through the sparks. Trail and glitter are pre-rendered sprites drawn with
 * 'lighter' compositing; positions are analytic (birth + velocity * age) so the burst
 * reads the same at any frame rate. After the transition, sparse dust keeps twinkling
 * over the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRACE = 1.25;        // seconds to draw the pentagram
const SETTLE = 0.65;       // seconds the wand takes to exit after the burst
const EXIT_AT = 1.15;      // second the old view starts sinking
const ENTER_AT = 1.35;     // second the new view starts rising
const BURST_N = 300;       // glitter grains in the burst
const BURST_SPEED = [60, 460]; // px/s range for burst grains
const GRAVITY = 300;       // px/s^2 pulling glitter down
const STAR_R = 0.36;       // pentagram radius, as a fraction of the smaller viewport side
const DUST_N = 150;        // ambient grains kept alive on the new view
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('#sparkles');
const ctx = canvas.getContext('2d');
const academyView = document.querySelector('.view--academy');
const encoreView = document.querySelector('.view--encore');
const flyWand = document.querySelector('#flyWand');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cssW = 1;
let cssH = 1;
let starPts = [];
let segLen = [];
let totalLen = 1;

function layout() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cssW * DPR);
  canvas.height = Math.round(cssH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = cssW * 0.5;
  const cy = cssH * 0.44;
  const r = Math.min(cssW, cssH) * STAR_R;
  // Pentagram {5/2}: visit every second vertex, closing back on the first.
  const outer = [];
  for (let k = 0; k < 5; k++) {
    const ang = (-90 + k * 72) * (Math.PI / 180);
    outer.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
  }
  const order = [0, 2, 4, 1, 3, 0];
  starPts = order.map((i) => outer[i]);
  segLen = [];
  totalLen = 0;
  for (let i = 0; i < starPts.length - 1; i++) {
    const d = Math.hypot(starPts[i + 1][0] - starPts[i][0], starPts[i + 1][1] - starPts[i][1]);
    segLen.push(d);
    totalLen += d;
  }
}
layout();
window.addEventListener('resize', layout);

function pointAt(t, out) {
  const d = Math.max(0, Math.min(1, t)) * totalLen;
  let acc = 0;
  for (let i = 0; i < segLen.length; i++) {
    const L = segLen[i];
    if (acc + L >= d || i === segLen.length - 1) {
      const k = L > 0 ? (d - acc) / L : 0;
      const a = starPts[i];
      const b = starPts[i + 1];
      out.x = a[0] + (b[0] - a[0]) * k;
      out.y = a[1] + (b[1] - a[1]) * k;
      out.ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return out;
    }
    acc += L;
  }
  out.x = starPts[0][0];
  out.y = starPts[0][1];
  out.ang = 0;
  return out;
}

// Two sprites, built once: a soft gold glow and a hard four-point sparkle.
function makeSprite(draw) {
  const s = document.createElement('canvas');
  s.width = 48;
  s.height = 48;
  const c = s.getContext('2d');
  draw(c);
  return s;
}
const glowSprite = makeSprite((c) => {
  const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, 'rgba(255, 217, 138, 0.95)');
  g.addColorStop(0.4, 'rgba(255, 190, 92, 0.45)');
  g.addColorStop(1, 'rgba(255, 190, 92, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
});
const sparkSprite = makeSprite((c) => {
  c.strokeStyle = 'rgba(255, 247, 230, 0.95)';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(24, 4);
  c.lineTo(24, 44);
  c.moveTo(4, 24);
  c.lineTo(44, 24);
  c.stroke();
});

const grains = [];
const tip = { x: 0, y: 0, ang: 0 };
const tang = { x: 0, y: 0, ang: 0 };
const trace = { t: 0 };
const exit = { e: 0 };
let done = false;
let lastMs = 0;

function spawn(x, y, vx, vy, life, scale, sprite, grav) {
  if (grains.length > 900) grains.shift();
  grains.push({ x, y, vx, vy, born: performance.now() / 1000, life, scale, sprite, grav, ph: Math.random() * TAU });
}

const TAU = Math.PI * 2;

function spawnBurst() {
  const cx = starPts[0][0];
  const cy = (starPts[0][1] + starPts[2][1]) / 2;
  const centreY = starPts.reduce((s, p) => s + p[1], 0) / starPts.length;
  for (let i = 0; i < BURST_N; i++) {
    const ang = Math.random() * TAU;
    const speed = BURST_SPEED[0] + Math.random() * (BURST_SPEED[1] - BURST_SPEED[0]);
    spawn(
      cx + (Math.random() - 0.5) * 40,
      (centreY + cy) / 2 + (Math.random() - 0.5) * 40,
      Math.cos(ang) * speed,
      Math.sin(ang) * speed * 0.85,
      0.6 + Math.random() * 0.7,
      5 + Math.random() * 11,
      Math.random() < 0.7 ? glowSprite : sparkSprite,
      GRAVITY
    );
  }
}

let lastEmit = 0;
function emitTrail(now) {
  if (trace.t <= 0 || trace.t >= 1) return;
  if (now - lastEmit < 0.01) return;
  lastEmit = now;
  for (let i = 0; i < 4; i++) {
    const jx = (Math.random() - 0.5) * 14;
    const jy = (Math.random() - 0.5) * 14;
    spawn(
      tip.x + jx,
      tip.y + jy,
      Math.cos(tip.ang) * 40 + (Math.random() - 0.5) * 70,
      Math.sin(tip.ang) * 40 + (Math.random() - 0.5) * 70,
      0.4 + Math.random() * 0.5,
      4 + Math.random() * 9,
      Math.random() < 0.5 ? glowSprite : sparkSprite,
      70
    );
  }
}

function draw(now) {
  ctx.clearRect(0, 0, cssW, cssH);
  if (trace.t <= 0 && grains.length === 0) return;
  ctx.globalCompositeOperation = 'lighter';

  // The sigil line, drawn up to the wand tip; it dims as the wand exits after the burst.
  if (trace.t > 0) {
    const steps = 90;
    const dim = 1 - 0.72 * exit.e;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255, 200, 110, ${(0.16 * dim).toFixed(3)})`;
    ctx.lineWidth = 12;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      pointAt((i / steps) * trace.t, tip);
      if (i === 0) ctx.moveTo(tip.x, tip.y);
      else ctx.lineTo(tip.x, tip.y);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 236, 190, ${(0.85 * dim).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    pointAt(trace.t, tip);
    emitTrail(now);
  }

  // Glitter: analytic positions, culled in place.
  for (let i = grains.length - 1; i >= 0; i--) {
    const g = grains[i];
    const age = now - g.born;
    if (age >= g.life) {
      grains[i] = grains[grains.length - 1];
      grains.pop();
      continue;
    }
    const a = age / g.life;
    let alpha = a < 0.15 ? a / 0.15 : 1 - (a - 0.15) / 0.85;
    if (g.twinkle) alpha *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 6 + g.ph));
    const x = g.x + g.vx * age;
    const y = g.y + g.vy * age + 0.5 * g.grav * age * age;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(g.sprite, x - g.scale / 2, y - g.scale / 2, g.scale, g.scale);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // The flying wand rides the trace, then exits up and away after the burst.
  const active = trace.t > 0 && exit.e < 1;
  if (active) {
    pointAt(trace.t, tip);
    pointAt(Math.max(0, trace.t - 0.02), tang);
    const deg = (Math.atan2(tip.y - tang.y, tip.x - tang.x) * 180) / Math.PI;
    const ex = tip.x + exit.e * 190;
    const ey = tip.y - exit.e * 170;
    flyWand.style.opacity = String(1 - exit.e);
    flyWand.style.transform = `translate(${ex}px, ${ey}px) rotate(${deg + exit.e * 40}deg)`;
  } else {
    flyWand.style.opacity = '0';
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - lastMs));
  lastMs = now;
  if (done && grains.length < DUST_N && Math.random() < 0.6) {
    spawn(
      cssW * (0.18 + Math.random() * 0.64),
      cssH * (0.16 + Math.random() * 0.6),
      (Math.random() - 0.5) * 16,
      -6 - Math.random() * 14,
      1.2 + Math.random() * 0.6,
      3 + Math.random() * 6,
      Math.random() < 0.5 ? glowSprite : sparkSprite,
      4,
      true
    );
    if (grains.length) grains[grains.length - 1].twinkle = true;
  }
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const tl = gsap.timeline({ paused: true, onComplete() { done = true; } });
tl.to(trace, { t: 1, duration: TRACE, ease: 'power1.inOut' }, 0)
  .add(spawnBurst, TRACE)
  .to(exit, { e: 1, duration: SETTLE, ease: 'power2.in' }, TRACE)
  .to(academyView, { autoAlpha: 0, scale: 0.965, yPercent: -4, duration: 0.4, ease: 'power2.in' }, EXIT_AT)
  .fromTo(encoreView, { autoAlpha: 0, scale: 1.05 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: 'power2.out', immediateRender: false }, ENTER_AT);

function resetViews() {
  gsap.set(academyView, { autoAlpha: 1, scale: 1, yPercent: 0 });
  gsap.set(encoreView, { autoAlpha: 0, scale: 1.05 });
}

let cast = false;
function castSpell() {
  if (tl.isActive()) return;
  cast = true;
  done = false;
  grains.length = 0;
  trace.t = 0;
  exit.e = 0;
  resetViews();
  tl.restart();
}

function reverseCharm() {
  cast = false;
  done = false;
  tl.pause(0);
  trace.t = 0;
  exit.e = 0;
  grains.length = 0;
  resetViews();
}

document.querySelector('.wand-btn').addEventListener('click', castSpell);
document.querySelector('.back-btn').addEventListener('click', reverseCharm);
