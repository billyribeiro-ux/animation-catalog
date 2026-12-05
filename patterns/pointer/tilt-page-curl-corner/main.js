/**
 * Page curl corner. The poster's lower-left corner is a triangular flap hinged along its
 * diagonal crease: the closer the pointer comes to the corner, the higher the flap
 * rotates out of the plane (rotate3d about the crease axis), first showing the artwork's
 * front face, then past 90° its paper reverse — with a contact shadow along the crease
 * and a drop shadow that grows with the lift.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 700; // px from the corner at which the lift fades to nothing
const CURL_MIN_DEG = 20; // resting lift when the pointer is far away
const CURL_MAX_DEG = 170; // full fold when the pointer sits on the corner
const FOLLOW = 10; // how fast the flap catches the pointer
const CORNER = 200; // flap square size in px; keep in sync with the CSS
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const flap = document.querySelector('[data-flap]');
const front = document.querySelector('[data-front]');
const back = document.querySelector('[data-back]');
const shade = document.querySelector('[data-shade]');

const MIN = (CURL_MIN_DEG * Math.PI) / 180;
const MAX = (CURL_MAX_DEG * Math.PI) / 180;
const AXIS_X = Math.SQRT1_2;
const AXIS_Y = Math.SQRT1_2;

let rect = poster.getBoundingClientRect();
window.addEventListener('resize', () => {
  rect = poster.getBoundingClientRect();
});

const pointer = { x: null, y: null, sx: 0, sy: 0 };

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  if (pointer.sx === 0 && pointer.sy === 0) {
    pointer.sx = pointer.x;
    pointer.sy = pointer.y;
  }
});

let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;

  if (pointer.x !== null) {
    const k = 1 - Math.exp(-FOLLOW * dt);
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
  }

  const dist = Math.hypot(pointer.sx, pointer.sy - rect.height);
  let t = Math.max(0, Math.min(1, 1 - dist / REACH));
  // A slightly convex curve: the fold crosses its edge-on moment while the pointer is
  // still travelling, so settled views land on clearly visible front or back faces.
  const theta = MIN + (MAX - MIN) * Math.pow(t, 0.55);
  const lift = Math.sin(theta);

  flap.style.transform = `rotate3d(${AXIS_X}, ${AXIS_Y}, 0, ${theta.toFixed(4)}rad)`;
  const showBack = theta >= Math.PI / 2;
  front.style.visibility = showBack ? 'hidden' : 'visible';
  back.style.visibility = showBack ? 'visible' : 'hidden';
  shade.style.opacity = (lift * 0.6).toFixed(3);
  flap.style.filter =
    lift > 0.03
      ? `drop-shadow(0 ${(4 + 30 * lift).toFixed(1)}px ${(6 + 26 * lift).toFixed(1)}px rgba(25, 15, 5, ${(0.5 * lift).toFixed(2)}))`
      : 'none';

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
