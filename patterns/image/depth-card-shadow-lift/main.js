/**
 * Depth card shadow lift.
 *
 * Hovering the centered archival print elevates it smoothly off the dark studio backdrop,
 * expanding and softening its decoupled floor shadow while tilting in 3D perspective toward
 * the pointer with subtle inner-image parallax and moving paper sheen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_Y = -24; // px upward float when hovered
const LIFT_SCALE = 1.075; // scale multiplier at full elevation
const MAX_TILT_X = 12; // max vertical pitch degrees driven by pointer Y
const MAX_TILT_Y = 14; // max horizontal roll degrees driven by pointer X
const CENTER_BIAS_X = 3.5; // gentle welcoming tilt on center hover so lift reads immediately
const CENTER_BIAS_Y = -3.0;
const SHADOW_SHIFT = 36; // px directional offset of the expanded cast shadow
const RESPONSE_RATE = 8.5; // exponential damping rate (higher = snappier)
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const shadow = document.querySelector('[data-shadow]');
const glow = document.querySelector('[data-glow]');
const img = document.querySelector('[data-img]');
const sheen = document.querySelector('[data-sheen]');
const elevEl = document.querySelector('[data-elevation]');
const tiltEl = document.querySelector('[data-tilt]');

const target = { lift: 0, rx: 0, ry: 0, sx: 50, sy: 50, px: 0, py: 0 };
const cur = { lift: 0, rx: 0, ry: 0, sx: 50, sy: 50, px: 0, py: 0 };

function updateFromPointer(event) {
  const rect = card.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
  const dx = (nx - 0.5) * 2; // -1..1
  const dy = (ny - 0.5) * 2; // -1..1

  target.lift = 1;
  target.rx = -dy * MAX_TILT_X + CENTER_BIAS_X * (1 - Math.abs(dy));
  target.ry = dx * MAX_TILT_Y + CENTER_BIAS_Y * (1 - Math.abs(dx));
  target.sx = nx * 100;
  target.sy = ny * 100;
  target.px = -dx * 12;
  target.py = -dy * 9;
}

card.addEventListener('pointerenter', updateFromPointer);
card.addEventListener('pointermove', updateFromPointer);
card.addEventListener('pointerleave', () => {
  target.lift = 0;
  target.rx = 0;
  target.ry = 0;
  target.px = 0;
  target.py = 0;
});

function render() {
  const lift = cur.lift;
  const scale = 1 + (LIFT_SCALE - 1) * lift;
  const ty = LIFT_Y * lift;

  card.style.transform =
    `translate3d(0, ${ty.toFixed(2)}px, ${(lift * 48).toFixed(1)}px) ` +
    `rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg) ` +
    `scale(${scale.toFixed(4)})`;

  // Shadow expands, blurs, and shifts opposite the tilt angle as the card rises.
  const shX = -cur.ry * (SHADOW_SHIFT / MAX_TILT_Y);
  const shY = 10 + lift * 44 + cur.rx * (SHADOW_SHIFT / MAX_TILT_X) * 0.55;
  const shScale = 0.96 + lift * 0.16;
  const shBlur = 18 + lift * 36;
  const shOpacity = 0.55 + lift * 0.3;

  shadow.style.transform = `translate3d(${shX.toFixed(1)}px, ${shY.toFixed(1)}px, 0) scale(${shScale.toFixed(3)})`;
  shadow.style.filter = `blur(${shBlur.toFixed(1)}px)`;
  shadow.style.opacity = shOpacity.toFixed(3);

  glow.style.opacity = (0.22 + lift * 0.55).toFixed(3);
  glow.style.transform = `translate3d(${(cur.ry * 3).toFixed(1)}px, ${(-cur.rx * 2.5).toFixed(1)}px, 0) scale(${(0.95 + lift * 0.22).toFixed(3)})`;

  img.style.transform = `scale(1.08) translate3d(${cur.px.toFixed(2)}px, ${cur.py.toFixed(2)}px, 0)`;

  sheen.style.opacity = (lift * 0.92).toFixed(3);
  sheen.style.setProperty('--sx', `${cur.sx.toFixed(1)}%`);
  sheen.style.setProperty('--sy', `${cur.sy.toFixed(1)}%`);

  const mm = Math.round(lift * 28);
  elevEl.textContent = lift > 0.15
    ? `ELEVATED · HEIGHT ${String(mm).padStart(2, '0')} mm`
    : 'RESTING · ELEVATION 00 mm';
  tiltEl.textContent = `TILT ${cur.rx >= 0 ? '+' : ''}${cur.rx.toFixed(1)}° / ${cur.ry >= 0 ? '+' : ''}${cur.ry.toFixed(1)}°`;
}

let last = performance.now();
render();

function frame(now) {
  const dt = Math.max(0.001, Math.min(0.4, (now - last) / 1000));
  last = now;
  const alpha = 1 - Math.exp(-RESPONSE_RATE * dt);

  cur.lift += (target.lift - cur.lift) * alpha;
  cur.rx += (target.rx - cur.rx) * alpha;
  cur.ry += (target.ry - cur.ry) * alpha;
  cur.sx += (target.sx - cur.sx) * alpha;
  cur.sy += (target.sy - cur.sy) * alpha;
  cur.px += (target.px - cur.px) * alpha;
  cur.py += (target.py - cur.py) * alpha;

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
