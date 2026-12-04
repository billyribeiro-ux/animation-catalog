/**
 * Plucked-string harp. Twelve horizontal SVG strings span the stage. When the pointer crosses
 * a string's rest line, the crossing point and speed set the amplitude of a damped standing
 * wave: mode one gives the broad slow bow, mode two the bright chatter on top, each excited
 * according to where along the string the crossing landed. While the hand rests between the
 * lines, nearby strings bend gently toward it. Path geometry is written to the d attribute
 * every frame; the stylesheet only ever styles stroke colour and width.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRINGS = 12;
const TOP_SHARE = 0.34;  // first string, as a share of the stage height
const BOTTOM_SHARE = 0.86;
const SEGMENTS = 44;     // points sampled along each string
const DECAY = 0.9;       // amplitude lost per second, exponential
const FUNDAMENTAL = 2.3; // Hz of the first mode
const SECOND = 3.75;     // Hz of the second mode
const PLUCK_MAX = 30;    // px cap on pluck amplitude
const SPEED_GAIN = 0.26; // pluck amplitude per px/s of crossing speed
const BEND = 14;         // px a string bends toward a resting pointer
const BEND_Y = 95;       // px vertical falloff of the bend
const BEND_X = 150;      // px horizontal falloff of the bend
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const svg = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const NS = 'http://www.w3.org/2000/svg';

let width = 1;
let height = 1;
const strings = [];

function build() {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  strings.length = 0;
  const gap = (BOTTOM_SHARE - TOP_SHARE) / (STRINGS - 1);
  for (let index = 0; index < STRINGS; index++) {
    const hue = Math.round(172 + (index / (STRINGS - 1)) * 68);
    const colour = `hsl(${hue} 62% 64%)`;
    const glow = document.createElementNS(NS, 'path');
    glow.setAttribute('stroke', colour);
    glow.setAttribute('stroke-width', '6');
    glow.setAttribute('fill', 'none');
    glow.setAttribute('stroke-linecap', 'round');
    glow.setAttribute('opacity', '0.14');
    const core = document.createElementNS(NS, 'path');
    core.setAttribute('stroke', colour);
    core.setAttribute('stroke-width', '1.6');
    core.setAttribute('fill', 'none');
    core.setAttribute('stroke-linecap', 'round');
    svg.append(glow, core);
    strings.push({
      y0: height * (TOP_SHARE + gap * index),
      a1: 0, a2: 0, t1: 0, t2: 0,
      glow, core,
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const gap = (BOTTOM_SHARE - TOP_SHARE) / (STRINGS - 1);
  strings.forEach((s, index) => {
    s.y0 = height * (TOP_SHARE + gap * index);
  });
}

build();
layout();
window.addEventListener('resize', layout);

// Pluck detection runs on every pointermove: a sign change of (y - stringY) between events
// means the hand crossed the line, wherever the pointer was horizontally at that moment.
let prevX = 0;
let prevY = null;
let prevT = 0;
window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  const now = performance.now();
  const dtm = Math.max(8, now - prevT);
  if (prevY !== null) {
    const dy = y - prevY;
    if (dy !== 0) {
      const speed = Math.abs(dy) / (dtm / 1000);
      const amp = Math.min(PLUCK_MAX, 3 + speed * SPEED_GAIN);
      for (let index = 0; index < strings.length; index++) {
        const s = strings[index];
        const a = prevY - s.y0;
        const b = y - s.y0;
        const crossed = (a < 0) !== (b < 0);
        if (!crossed) continue;
        const f = Math.abs(a) / (Math.abs(dy) || 1);
        const ux = Math.min(1, Math.max(0, (prevX + (x - prevX) * f) / width));
        s.a1 = Math.max(s.a1 * 0.35, amp * Math.sin(Math.PI * ux));
        s.a2 = amp * 0.55 * Math.sin(2 * Math.PI * ux) * (Math.random() < 0.5 ? -1 : 1);
        s.t1 = 0;
        s.t2 = 0;
        readout.innerHTML = `pluck — <b>string ${String(index + 1).padStart(2, '0')}</b> · amp ${Math.round(s.a1)} px`;
      }
    }
  }
  prevX = x;
  prevY = y;
  prevT = now;
});

// The bend and the vibration are rendered from a smoothed pointer so the lines lean, not snap.
let px = -4000;
let py = -4000;
let smoothX = px;
let smoothY = py;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = Math.min(1, dt * 12);
  smoothX += (px - smoothX) * k;
  smoothY += (py - smoothY) * k;

  for (const s of strings) {
    s.t1 += dt;
    s.t2 += dt;
    s.a1 *= Math.exp(-DECAY * dt);
    s.a2 *= Math.exp(-DECAY * 1.4 * dt);

    const vy = smoothY - s.y0;
    const bendY = Math.exp(-(vy * vy) / (BEND_Y * BEND_Y));
    const direction = vy > 0 ? 1 : -1;
    const w1 = 2 * Math.PI * FUNDAMENTAL * s.t1;
    const w2 = 2 * Math.PI * SECOND * s.t2;

    let d = '';
    for (let seg = 0; seg <= SEGMENTS; seg++) {
      const u = seg / SEGMENTS;
      const x = u * width;
      const bendX = Math.exp(-(((x - smoothX) * (x - smoothX)) / (BEND_X * BEND_X)));
      const y =
        s.y0 +
        s.a1 * Math.sin(Math.PI * u) * Math.cos(w1) +
        s.a2 * Math.sin(2 * Math.PI * u) * Math.cos(w2) +
        direction * BEND * bendY * bendX;
      d += (seg === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    s.glow.setAttribute('d', d);
    s.core.setAttribute('d', d);
    s.core.setAttribute('opacity', (0.68 + Math.min(0.32, (s.a1 + Math.abs(s.a2)) / 40)).toFixed(2));
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});
