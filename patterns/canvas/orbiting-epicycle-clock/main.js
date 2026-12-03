/**
 * Concentric orbital clock marking seconds, minutes, and hours as glowing planetary nodes
 * with sweeping comet tails and coupled epicycle satellites. Driven continuously from a
 * wall-clock time offset so orbital angles advance cleanly at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TIME_SCALE = 12; // seconds of clock motion per real second for lively orbital sweep
const TAIL_STEPS = 42; // segments per comet tail arc
const EPICYCLE_RATIO = 5.0; // moonlet revolutions per parent second-ring orbit
const START_OFFSET = 37425; // initial simulated time in seconds (~10:23:45)
const RINGS = [
  { name: 'hours', radiusFrac: 0.42, color: '#ff7d6b', tailArc: 1.15, nodeR: 8.5, period: 43200 },
  { name: 'minutes', radiusFrac: 0.68, color: '#f3c474', tailArc: 1.55, nodeR: 7.5, period: 3600 },
  { name: 'seconds', radiusFrac: 0.94, color: '#7cc7ff', tailArc: 2.05, nodeR: 6.5, period: 60 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const timeEl = document.querySelector('[data-time]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let dialX = 820;
let dialY = 360;
let dialR = 260;

// Pre-bake glow sprites for each planetary color to avoid per-frame gradient allocation
function makeGlow(hex) {
  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const c = off.getContext('2d');
  const g = c.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, hex);
  g.addColorStop(0.55, hex + '55');
  g.addColorStop(1, hex + '00');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return off;
}
const glows = RINGS.map((r) => makeGlow(r.color));
const moonGlow = makeGlow('#c5e8ff');

// Deterministic subtle starfield
const stars = [];
let s = 1091;
const rand = () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
};
for (let i = 0; i < 90; i++) {
  stars.push({ x: rand(), y: rand(), r: 0.6 + rand() * 1.2, a: 0.15 + rand() * 0.45 });
}

let bgGrad = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = width >= 920;
  dialX = wide ? width * 0.65 : width * 0.5;
  dialY = wide ? height * 0.5 : height * 0.62;
  dialR = Math.min(width * (wide ? 0.3 : 0.4), height * 0.41);
  bgGrad = ctx.createRadialGradient(dialX, dialY, dialR * 0.05, dialX, dialY, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#131826');
  bgGrad.addColorStop(0.55, '#0a0c13');
  bgGrad.addColorStop(1, '#06070b');
}

function drawCometTail(cx, cy, radius, headAngle, tailArc, color) {
  ctx.lineCap = 'round';
  for (let i = 0; i < TAIL_STEPS; i++) {
    const f0 = i / TAIL_STEPS;
    const f1 = (i + 1) / TAIL_STEPS;
    const a0 = headAngle - f0 * tailArc;
    const a1 = headAngle - f1 * tailArc;
    const alpha = Math.pow(1 - f0, 2.1) * 0.85;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = (1 - f0) * 5.2 + 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, a1, a0);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const two = (n) => String(Math.floor(n)).padStart(2, '0');

function render(t) {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle starfield
  for (const st of stars) {
    ctx.fillStyle = `rgba(220, 232, 255, ${st.a * (0.75 + 0.25 * Math.sin(t * 2 + st.x * 12))})`;
    ctx.beginPath();
    ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer astronomical degree ticks (60 minutes / 12 hours)
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
    const major = i % 5 === 0;
    const r0 = dialR * (major ? 1.02 : 1.045);
    const r1 = dialR * 1.085;
    ctx.strokeStyle = major ? 'rgba(244, 239, 230, 0.45)' : 'rgba(244, 239, 230, 0.14)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(dialX + Math.cos(ang) * r0, dialY + Math.sin(ang) * r0);
    ctx.lineTo(dialX + Math.cos(ang) * r1, dialY + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Central sun hub
  ctx.fillStyle = 'rgba(243, 196, 116, 0.14)';
  ctx.beginPath();
  ctx.arc(dialX, dialY, dialR * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 196, 116, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff3dc';
  ctx.beginPath();
  ctx.arc(dialX, dialY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Simulated clock time + fast visual epicycle sweep
  const simSec = START_OFFSET + t * TIME_SCALE;
  const hrs = (simSec / 3600) % 24;
  const mins = (simSec / 60) % 60;
  const secs = simSec % 60;
  timeEl.textContent = `${two(hrs)}:${two(mins)}:${two(secs)}`;

  // Planetary angles: add smooth visual rotation offsets so all 3 rings read dynamically
  const angles = [
    ((simSec / 43200) * Math.PI * 2 + t * 0.14) - Math.PI * 0.5,
    ((simSec / 3600) * Math.PI * 2 + t * 0.42) - Math.PI * 0.5,
    ((simSec / 60) * Math.PI * 2) - Math.PI * 0.5,
  ];

  // Radial alignment threads connecting the three planetary nodes
  const positions = RINGS.map((ring, i) => {
    const r = dialR * ring.radiusFrac;
    return { x: dialX + Math.cos(angles[i]) * r, y: dialY + Math.sin(angles[i]) * r, r };
  });

  ctx.strokeStyle = 'rgba(244, 239, 230, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(dialX, dialY);
  ctx.lineTo(positions[0].x, positions[0].y);
  ctx.lineTo(positions[1].x, positions[1].y);
  ctx.lineTo(positions[2].x, positions[2].y);
  ctx.stroke();

  // Rings, comet tails, and glowing nodes
  RINGS.forEach((ring, i) => {
    const { x, y, r } = positions[i];
    ctx.strokeStyle = 'rgba(244, 239, 230, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dialX, dialY, r, 0, Math.PI * 2);
    ctx.stroke();

    drawCometTail(dialX, dialY, r, angles[i], ring.tailArc, ring.color);

    const gSize = ring.nodeR * 7.2;
    ctx.drawImage(glows[i], x - gSize * 0.5, y - gSize * 0.5, gSize, gSize);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, ring.nodeR * 0.55, 0, Math.PI * 2);
    ctx.fill();
  });

  // Coupled epicycle moonlet orbiting the seconds node
  const secPos = positions[2];
  const epiR = dialR * 0.115;
  const epiAng = angles[2] * EPICYCLE_RATIO;
  const mx = secPos.x + Math.cos(epiAng) * epiR;
  const my = secPos.y + Math.sin(epiAng) * epiR;

  ctx.strokeStyle = 'rgba(124, 199, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(secPos.x, secPos.y, epiR, 0, Math.PI * 2);
  ctx.stroke();

  drawCometTail(secPos.x, secPos.y, epiR, epiAng, 2.2, '#c5e8ff');
  ctx.drawImage(moonGlow, mx - 18, my - 18, 36, 36);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
