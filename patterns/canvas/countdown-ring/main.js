/**
 * Countdown ring. One arc carries the whole count: its sweep is the time left and its head is a
 * comet that cools toward its tail. Each second fires a pulse ring and rolls the digits, and at
 * zero the ring flashes and the count starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SECONDS = 10; // length of one countdown in seconds
const START_AT = 7.35; // seconds left on the first frame, so the ring opens mid-count
const RADIUS = 186; // px radius of the arc in a 1280×720 hero
const STROKE = 22; // px thickness of the arc
const ROLL = 0.42; // seconds a digit takes to roll into place
const PULSE_TIME = 0.7; // seconds a second-tick pulse takes to fade
const PULSE_REACH = 58; // px a pulse travels beyond the arc
const LIFTOFF = 1.2; // seconds the flash holds before the next count begins
const SEGMENTS = 56; // arc slices that make the head-to-tail gradient
const STARS = 70; // pinpricks of light behind the ring
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const TOP = -Math.PI / 2;

// The digits are canvas text, so the display font has to be asked for by name.
document.fonts.load("200 120px 'Mona Sans Var'");

const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(a[2] + (b[2] - a[2]) * t)})`;
const COOL = [122, 74, 42]; // the tail of the arc: amber cooled into the background
const WARM = [255, 124, 44]; // the arc near its head
const TIP = [255, 226, 160]; // the white-hot stretch just before the head
const LABEL = Array.from({ length: 12 }, (_, value) => String(value).padStart(2, '0'));
// The gradient along the arc never changes, so it is mixed once.
const ARC = Array.from({ length: SEGMENTS }, (_, index) => {
  const along = (index + 1) / SEGMENTS;
  return along > 0.86 ? mix(WARM, TIP, (along - 0.86) / 0.14) : mix(COOL, WARM, (along / 0.86) ** 1.5);
});
const ORBITS = [
  [1.42, 9, 3], // radius, seconds per lap (negative to reverse) and size of the satellite
  [1.78, -14, 2.2],
];
const SWEEPS = [
  [0, 'rgba(255, 209, 102, 0.3)'], // offset and colour of the arcs circling inside the ring
  [Math.PI, 'rgba(255, 209, 102, 0.14)'],
];

// Glow for the comet head: drawn once, stamped every frame.
const glow = document.createElement('canvas');
glow.width = glow.height = 128;
{
  const shade = glow.getContext('2d');
  const radial = shade.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, 'rgba(255, 226, 160, 0.9)');
  radial.addColorStop(0.3, 'rgba(255, 124, 44, 0.36)');
  radial.addColorStop(1, 'rgba(255, 90, 31, 0)');
  shade.fillStyle = radial;
  shade.fillRect(0, 0, 128, 128);
}

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const starX = new Float32Array(STARS);
const starY = new Float32Array(STARS);
const starP = new Float32Array(STARS);
for (let i = 0; i < STARS; i++) {
  starX[i] = random();
  starY[i] = random();
  starP[i] = random() * TAU;
}

let width = 0;
let height = 0;
let unit = 1;
let cx = 0;
let cy = 0;
let fontBig = '';
let fontSmall = '';
let fontWord = '';
let fontLabel = '';
let tracking = '0px';
let trackingWide = '0px';

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.5, Math.min(height / 720, width / 1280));
  const portrait = width < height * 0.95;
  cx = portrait ? width * 0.5 : width * 0.7;
  cy = portrait ? height * 0.68 : height * 0.5;
  const px = (size) => Math.max(8, Math.round(size * unit));
  fontBig = `200 ${px(120)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  fontSmall = `500 ${px(46)}px 'Mona Sans Var', sans-serif`;
  fontWord = `800 ${px(42)}px 'Mona Sans Var', sans-serif`;
  fontLabel = `600 ${px(11)}px 'Inter Var', sans-serif`;
  tracking = `${Math.round(3.2 * unit)}px`;
  trackingWide = `${Math.round(5 * unit)}px`;
}

let shown = '';

function draw(t) {
  const left = (((START_AT - t) % SECONDS) + SECONDS) % SECONDS;
  const share = left / SECONDS; // 1 is a full ring
  const age = SECONDS - left; // seconds since this count began
  const R = RADIUS * unit;
  const inner = STROKE * unit;
  const flash = age < LIFTOFF;

  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(0, 0, width, height);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.3);
  halo.addColorStop(0, 'rgba(255, 124, 44, 0.16)');
  halo.addColorStop(0.5, 'rgba(255, 90, 31, 0.05)');
  halo.addColorStop(1, 'rgba(255, 90, 31, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#f4f1ea';
  for (let i = 0; i < STARS; i++) {
    const big = i % 7 === 0 ? 2 : 1;
    ctx.globalAlpha = 0.16 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + starP[i]));
    ctx.fillRect(Math.round(starX[i] * width), Math.round(starY[i] * height), big, big);
  }
  ctx.globalAlpha = 1;

  // Two faint orbits with a satellite each, so the space around the ring is alive too.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.07)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.42, 0, TAU);
  ctx.moveTo(cx + R * 1.78, cy);
  ctx.arc(cx, cy, R * 1.78, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(244, 241, 234, 0.6)';
  for (const [orbit, lap, size] of ORBITS) {
    const angle = TOP + (t * TAU) / lap;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * R * orbit, cy + Math.sin(angle) * R * orbit, size * unit, 0, TAU);
    ctx.fill();
  }

  // Sixty ticks: short ones for the tenths of the ring, long ones every whole second.
  const tickIn = R + inner * 0.5 + 13 * unit;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.2)';
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const angle = TOP + (TAU * i) / 60;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    ctx.moveTo(cx + c * tickIn, cy + s * tickIn);
    ctx.lineTo(cx + c * (tickIn + 5 * unit), cy + s * (tickIn + 5 * unit));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.45)';
  ctx.beginPath();
  for (let i = 0; i < 60; i += 5) {
    const angle = TOP + (TAU * i) / 60;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    ctx.moveTo(cx + c * tickIn, cy + s * tickIn);
    ctx.lineTo(cx + c * (tickIn + 10 * unit), cy + s * (tickIn + 10 * unit));
  }
  ctx.stroke();

  // The track, then the arc in slices so its colour can run from cool tail to hot head.
  ctx.lineWidth = inner;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.07)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();
  const head = TOP + TAU * share;
  for (let i = 0; i < SEGMENTS; i++) {
    ctx.strokeStyle = ARC[i];
    ctx.beginPath();
    ctx.arc(cx, cy, R, TOP + ((head - TOP) * i) / SEGMENTS, TOP + ((head - TOP) * (i + 1)) / SEGMENTS + 0.012);
    ctx.stroke();
  }
  const hx = cx + Math.cos(head) * R;
  const hy = cy + Math.sin(head) * R;
  ctx.fillStyle = ARC[SEGMENTS - 1];
  ctx.beginPath();
  ctx.arc(hx, hy, inner * 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = ARC[0];
  ctx.beginPath();
  ctx.arc(cx, cy - R, inner * 0.5, 0, TAU);
  ctx.fill();

  const glowSize = inner * 4.6;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 9);
  ctx.drawImage(glow, hx - glowSize / 2, hy - glowSize / 2, glowSize, glowSize);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // Two arcs circle inside the ring once a second.
  ctx.lineWidth = 2 * unit;
  for (const [offset, color] of SWEEPS) {
    const angle = TOP + TAU * (t % 1) + offset;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, R - inner * 0.5 - 18 * unit, angle, angle + 1.2);
    ctx.stroke();
  }

  if (flash) {
    const p = age / LIFTOFF;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3 * unit * (1 - p);
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 280 * unit * (1 - (1 - p) ** 3), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, (1 - p) * 3);
    ctx.font = fontWord;
    ctx.textAlign = 'center';
    ctx.letterSpacing = trackingWide;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('LIFTOFF', cx, cy + 15 * unit);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  } else {
    const since = 1 - (left % 1); // seconds since the last whole second
    const p = since / PULSE_TIME;
    if (p < 1) {
      ctx.globalAlpha = (1 - p) ** 2 * 0.7;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2 * unit * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, R + inner * 0.5 + PULSE_REACH * unit * (1 - (1 - p) ** 3), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Digits roll up like an odometer, inside a band that hides the halves entering and leaving.
    const second = Math.floor(left);
    const lift = 1 - (1 - Math.min(1, since / ROLL)) ** 3;
    const base = cy + 42 * unit;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - R, cy - 72 * unit, R * 2, 124 * unit);
    ctx.clip();
    ctx.textAlign = 'center';
    ctx.font = fontBig;
    ctx.fillStyle = '#f4f1ea';
    ctx.globalAlpha = 1 - lift;
    ctx.fillText(LABEL[second + 1], cx - 30 * unit, base - lift * 90 * unit);
    ctx.globalAlpha = 1;
    ctx.fillText(LABEL[second], cx - 30 * unit, base + (1 - lift) * 90 * unit);
    // The tenth spins ten times faster.
    const tenth = Math.floor(left * 10) % 10;
    const spin = 1 - (1 - Math.min(1, (1 - ((left * 10) % 1)) / 0.14)) ** 2;
    ctx.font = fontSmall;
    ctx.fillStyle = '#ffb15c';
    ctx.globalAlpha = 1 - spin;
    ctx.fillText(LABEL[(tenth + 1) % 10], cx + 87 * unit, base - spin * 34 * unit);
    ctx.globalAlpha = 1;
    ctx.fillText(LABEL[tenth], cx + 87 * unit, base + (1 - spin) * 34 * unit);
    ctx.restore();
    ctx.fillRect(cx + 54 * unit, base - 10 * unit, 5 * unit, 5 * unit);
    ctx.globalAlpha = 0.55;
    ctx.font = fontLabel;
    ctx.letterSpacing = tracking;
    ctx.fillText('SECONDS TO LIFTOFF', cx, cy + 82 * unit);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  const state = flash ? 'Liftoff' : left < 3.2 ? 'Terminal count' : 'Nominal';
  if (state !== shown) {
    shown = state;
    readout.textContent = state;
  }
}

layout();
new ResizeObserver(layout).observe(hero);

const start = performance.now();
requestAnimationFrame(function frame(now) {
  draw((now - start) / 1000);
  requestAnimationFrame(frame);
});
