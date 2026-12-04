/**
 * Radar sweep. A pre-rendered phosphor wedge rotates once per few seconds over a
 * static rings-and-spokes layer. Contacts flare when the leading edge crosses
 * their bearing and decay exponentially until the next pass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_RPS = 0.31; // beam rotations per second
const WEDGE_DEG = 74; // angular length of the fading trail
const FADE = 4.6; // seconds a contact stays visible after being swept
const RINGS = 5; // range rings
const RANGE_KM = 480; // range of the outer ring
const TRACKS = 12; // number of contacts
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bearingEl = document.querySelector('[data-bearing]');
const activeEl = document.querySelector('[data-active]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let width = 1;
let height = 1;
let center = { x: 0, y: 0 };
let radius = 100;
let staticLayer = null;
let sweepLayer = null;
let glow = null;
let prevSweep = 0;

let seed = 20260607;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Contacts: fixed lanes with a slow drift; the sweep re-lights them every pass.
const tracks = [];
for (let i = 0; i < TRACKS; i++) {
  tracks.push({
    angle: random() * TAU,
    baseRadius: 0.22 + random() * 0.7,
    drift: (random() - 0.5) * 0.02,
    bob: random() * TAU,
    bobSpeed: 0.05 + random() * 0.09,
    hostile: i % 4 === 3,
    lastLit: -99,
    id: 'T-' + String(i + 1).padStart(2, '0'),
  });
}

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(width * DPR);
  staticLayer.height = Math.round(height * DPR);
  const c = staticLayer.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const { x: cx, y: cy } = center;
  const glowGrad = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glowGrad.addColorStop(0, 'rgba(30, 96, 60, 0.32)');
  glowGrad.addColorStop(0.6, 'rgba(20, 66, 44, 0.16)');
  glowGrad.addColorStop(1, 'rgba(4, 9, 10, 0)');
  c.fillStyle = glowGrad;
  c.fillRect(0, 0, width, height);
  c.strokeStyle = 'rgba(120, 244, 170, 0.16)';
  c.fillStyle = 'rgba(150, 244, 182, 0.42)';
  c.lineWidth = 1;
  for (let r = 1; r <= RINGS; r++) {
    c.beginPath();
    c.arc(cx, cy, (radius * r) / RINGS, 0, TAU);
    c.stroke();
  }
  c.strokeStyle = 'rgba(120, 244, 170, 0.09)';
  for (let a = 0; a < 30; a++) {
    const rad = (a * Math.PI) / 30;
    c.beginPath();
    c.moveTo(cx + Math.cos(rad) * radius * 0.1, cy + Math.sin(rad) * radius * 0.1);
    c.lineTo(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius);
    c.stroke();
  }
  c.strokeStyle = 'rgba(150, 244, 182, 0.5)';
  c.font = `500 ${Math.round(10)}px ${MONO}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const big = deg % 30 === 0;
    const len = big ? 10 : 5;
    c.beginPath();
    c.moveTo(cx + Math.cos(rad) * (radius + 4), cy + Math.sin(rad) * (radius + 4));
    c.lineTo(cx + Math.cos(rad) * (radius + 4 + len), cy + Math.sin(rad) * (radius + 4 + len));
    c.stroke();
    if (big) c.fillText(String(deg).padStart(3, '0'), cx + Math.cos(rad) * (radius + 26), cy + Math.sin(rad) * (radius + 26));
  }
  c.strokeStyle = 'rgba(120, 244, 170, 0.3)';
  c.beginPath();
  c.arc(cx, cy, radius + 4, 0, TAU);
  c.stroke();
}

function buildSweep() {
  sweepLayer = document.createElement('canvas');
  const size = Math.ceil((radius + 30) * 2 * DPR);
  sweepLayer.width = size;
  sweepLayer.height = size;
  const c = sweepLayer.getContext('2d');
  const r = (radius + 22) * DPR;
  const mid = size / 2;
  const wedge = (WEDGE_DEG * Math.PI) / 180;
  const steps = 110;
  const slice = wedge / steps;
  for (let i = 0; i < steps; i++) {
    const f = i / steps;
    const a0 = -slice * i - slice * 0.9;
    const a1 = -slice * (i + 1);
    c.beginPath();
    c.moveTo(mid, mid);
    c.arc(mid, mid, r, a0, a1, true);
    c.closePath();
    c.fillStyle = `rgba(89, 231, 154, ${Math.pow(1 - f, 1.7) * 0.42})`;
    c.fill();
  }
  c.strokeStyle = 'rgba(184, 255, 212, 0.9)';
  c.lineWidth = 1.6 * DPR;
  c.beginPath();
  c.moveTo(mid, mid);
  c.lineTo(mid + Math.cos(0) * r, mid + Math.sin(0) * r);
  c.stroke();
}

function buildGlow() {
  glow = document.createElement('canvas');
  glow.width = 64;
  glow.height = 64;
  const c = glow.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(210, 255, 228, 1)');
  g.addColorStop(0.25, 'rgba(89, 231, 154, 0.8)');
  g.addColorStop(1, 'rgba(89, 231, 154, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const side = Math.min(width - (width >= 960 ? 430 : 60), height - 80);
  radius = Math.max(150, side / 2);
  center.x = Math.min(width * 0.64, width - radius - 50);
  center.y = height * 0.5;
  buildStatic();
  buildSweep();
  buildGlow();
}

function contactPosition(track, time) {
  const angle = track.angle + track.drift * time;
  const rad = track.baseRadius + Math.sin(time * track.bobSpeed + track.bob) * 0.05;
  const r = rad * radius;
  // bearing 0 points north, increasing clockwise
  return {
    x: center.x + Math.sin(angle) * r,
    y: center.y - Math.cos(angle) * r,
    angle,
    range: Math.round(rad * RANGE_KM),
  };
}

function render(now) {
  const t = now / 1000;
  const sweep = (t * SWEEP_RPS * TAU) % TAU;
  const travel = (((sweep - prevSweep) % TAU) + TAU) % TAU;
  let active = 0;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(staticLayer, 0, 0, width, height);

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const pos = contactPosition(track, t);
    const delta = (((pos.angle - prevSweep) % TAU) + TAU) % TAU;
    if (delta < travel && delta > 0 && track.baseRadius < 1.05) track.lastLit = t - (delta / travel) * 0.016;
    const age = t - track.lastLit;
    const bright = Math.max(0, 1 - age / FADE);
    if (bright > 0.01) active++;
    if (bright <= 0.01) continue;
    const size = (track.hostile ? 46 : 38) * (0.5 + bright * 0.5);
    ctx.globalAlpha = bright;
    ctx.drawImage(glow, pos.x - size / 2, pos.y - size / 2, size, size);
    if (age < 0.95) {
      const f = age / 0.95;
      ctx.strokeStyle = track.hostile
        ? `rgba(255, 179, 92, ${(1 - f) * 0.85})`
        : `rgba(184, 255, 212, ${(1 - f) * 0.85})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 5 + f * 26, 0, TAU);
      ctx.stroke();
    }
    if (bright > 0.45) {
      ctx.font = '500 10px ' + MONO;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = track.hostile ? '#ffb35c' : 'rgba(184, 255, 212, 0.85)';
      ctx.fillText(`${track.id} ${pos.range}`, pos.x + 11, pos.y - 8);
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(sweep);
  ctx.drawImage(sweepLayer, -(sweepLayer.width / DPR) / 2, -(sweepLayer.height / DPR) / 2, sweepLayer.width / DPR, sweepLayer.height / DPR);
  ctx.restore();

  bearingEl.textContent = String(Math.round((sweep * 180) / Math.PI) % 360).padStart(3, '0');
  activeEl.textContent = String(active).padStart(2, '0');
  prevSweep = sweep;
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
