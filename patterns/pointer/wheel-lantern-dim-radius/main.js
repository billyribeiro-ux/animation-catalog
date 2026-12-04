/**
 * Lantern: a small hanging lantern follows the cursor and pools warm light over a dark
 * page. The lit radius is one brightness value driving a spotlight hole, a wider halo and
 * the readout chip; the mouse wheel scales that brightness, the flame adds flicker and the
 * body sways gently as it is carried.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_RADIUS = 210; // lit radius at brightness 1, in px
const BRIGHTNESS_MIN = 0.3;
const BRIGHTNESS_MAX = 2.4;
const WHEEL_GAIN = 0.0016; // brightness multiplier per wheel notch
const FOLLOW = 7; // how quickly the lantern chases the cursor, per second
const FLICKER = 0.045; // share of radius the flame flicker wobbles
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const hole = document.querySelector('[data-hole]');
const halo = document.querySelector('[data-halo]');
const lantern = document.querySelector('[data-lantern]');
const flame = document.querySelector('[data-flame]');
const readout = document.querySelector('[data-readout]');

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, seen: false };
const light = { x: 0, y: 0, bright: 1, target: 1, lean: 0 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  if (!pointer.seen) {
    pointer.x = width * 0.52;
    pointer.y = height * 0.42;
  }
}
new ResizeObserver(resize).observe(stage);
resize();
light.x = pointer.x;
light.y = pointer.y;

const toLocal = (event) => {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};

window.addEventListener('pointermove', (event) => {
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
});

window.addEventListener(
  'wheel',
  (event) => {
    const next = light.target * Math.exp(-event.deltaY * WHEEL_GAIN);
    light.target = Math.max(BRIGHTNESS_MIN, Math.min(BRIGHTNESS_MAX, next));
  },
  { passive: true }
);

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt * FOLLOW);
  light.lean += ((light.x - pointer.x) * 0.08 - light.lean) * Math.min(1, dt * 6);
  light.x += (pointer.x - light.x) * ease;
  light.y += (pointer.y - light.y) * ease;
  light.bright += (light.target - light.bright) * Math.min(1, dt * 5);

  const flicker = 1 + FLICKER * (Math.sin(t * 9.7) + 0.6 * Math.sin(t * 23.1)) * 0.5;
  const radius = BASE_RADIUS * light.bright * flicker;
  const cx = light.x;
  const cy = light.y + 40; // the flame hangs just below the ring, so it is the light origin

  hole.style.transform =
    'translate(' + (cx - 300) + 'px, ' + (cy - 300) + 'px) scale(' + radius / 300 + ')';
  halo.style.transform =
    'translate(' + (cx - 450) + 'px, ' + (cy - 450) + 'px) scale(' + (radius * 1.9) / 450 + ')';

  const sway = Math.sin(t * 1.3) * 2 + Math.max(-7, Math.min(7, light.lean));
  lantern.style.transform =
    'translate(' + (light.x - 28) + 'px, ' + (light.y - 2) + 'px) rotate(' + sway + 'deg)';
  const pulse = 1 + 0.07 * Math.sin(t * 11.3);
  flame.setAttribute('transform', 'translate(28 42) scale(' + pulse + ') translate(-28 -42)');

  const label = 'radius ' + Math.round(radius) + ' px';
  if (readout.textContent !== label) readout.textContent = label;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
