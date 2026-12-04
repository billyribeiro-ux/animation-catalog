/**
 * Kinetic spiral vortex: the characters of a phrase sit on an Archimedean coil and every one
 * of them advances along it at a constant angular speed while its radius shrinks toward the
 * centre, so the phrase winds smoothly inward, fades out at the core and re-enters at the
 * rim. The angle uses the unbounded spiral parameter while the radius uses its sawtooth over
 * one arm, which makes the inward drift loop seamlessly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'INTO THE VORTEX · SLOWLY · INWARD · ';
const TURNS = 3.2; // revolutions in one arm of the coil
const SPEED = 0.33; // revolutions per second each character advances
const GAP_ANGLE = 0.24; // radians between neighbouring characters along the coil
const R_IN = 78; // px radius where characters fade away
const R_OUT_FRAC = 0.46; // outer radius as a fraction of the smaller viewport side
const FADE_BAND = 0.06; // fraction of the arm spent fading in and out
const SCALE_IN = 0.42; // glyph scale at the core relative to the rim
// ---------------------------------------------------------------------------------------------

const SPAN = TURNS * Math.PI * 2;
const SLOTS = Math.floor(SPAN / GAP_ANGLE);

const field = document.querySelector('[data-field]');
const svg = document.querySelector('[data-svg]');
const coilPath = document.querySelector('[data-coil]');
const readout = document.querySelector('[data-readout]');

const chars = [];
for (let i = 0; i < SLOTS; i++) {
  const ch = PHRASE[i % PHRASE.length];
  const span = document.createElement('span');
  span.textContent = ch;
  if (ch === '·') span.classList.add('accent');
  field.appendChild(span);
  chars.push(span);
}

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

let cx = 0;
let cy = 0;
let rOut = 0;

function layout() {
  const w = Math.max(1, field.clientWidth);
  const h = Math.max(1, field.clientHeight);
  cx = w / 2;
  cy = h / 2;
  rOut = Math.min(w, h) * R_OUT_FRAC;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  let d = '';
  for (let a = 0; a <= SPAN; a += 0.05) {
    const r = rOut - (rOut - R_IN) * (a / SPAN);
    const x = cx + Math.cos(a - Math.PI / 2) * r;
    const y = cy + Math.sin(a - Math.PI / 2) * r;
    d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  coilPath.setAttribute('d', d);
}

function frame(now) {
  const t = now / 1000;
  const base = SPEED * Math.PI * 2 * t;
  for (let i = 0; i < SLOTS; i++) {
    const theta = i * GAP_ANGLE + base;
    const u = (theta % SPAN) / SPAN;
    const r = rOut - (rOut - R_IN) * u;
    const a = theta - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const deg = (a * 180) / Math.PI + 90; // glyph aligned with the coil tangent
    const alpha = smooth(u / FADE_BAND) * smooth((1 - u) / FADE_BAND);
    const scale = SCALE_IN + (1 - SCALE_IN) * (1 - u);
    const el = chars[i];
    el.style.transform =
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) ` +
      `rotate(${deg.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    el.style.opacity = alpha.toFixed(3);
  }
  const deg = Math.round(((base * 180) / Math.PI) % 360);
  readout.textContent = `θ ${String(deg).padStart(3, '0')}°`;
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(field);
layout();
requestAnimationFrame(frame);
