/**
 * Perspective floor crawl. Rows of repeated type sit on a plane tilted back under a
 * perspective, and a wall-clock-driven offset carries them smoothly from the viewer
 * toward the horizon, where a fog gradient swallows them; each row then wraps around to
 * roll in underneath the camera again. Motion is a pure function of elapsed time, so it
 * stays smooth even when frames are sparse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 340; // px per second the rows travel across the floor, in floor-local space
const GAP = 300; // px between successive rows on the floor
const PHRASE = 'Drop 04 — Stencil XR — Night Run — '; // repeated along each row
const TILT = 63; // degrees the floor is tipped back from the viewer
// ---------------------------------------------------------------------------------------------

const floor = document.querySelector('[data-floor]');

function layout() {
  // Rebuild rows against the measured floor: enough of them, spaced GAP apart, to span
  // the whole plane with a couple spare so the wrap never shows an empty band.
  floor.textContent = '';
  const span = floor.offsetHeight;
  const count = Math.ceil(span / GAP) + 2;
  const rows = [];
  for (let i = 0; i < count; i++) {
    const row = document.createElement('p');
    row.className = 'row';
    row.innerHTML = PHRASE.repeat(3) + 'Stencil <em>XR</em>';
    row.style.transform = `translate3d(0, ${i * GAP}px, 0)`;
    floor.appendChild(row);
    rows.push(row);
  }
  return { rows, span };
}

gsap.set(floor, { rotationX: TILT });

let state = layout();
new ResizeObserver(() => {
  state = layout();
}).observe(floor);

const mod = (v, m) => ((v % m) + m) % m;

gsap.ticker.add(() => {
  const { rows, span } = state;
  const offset = gsap.ticker.time * SPEED;
  rows.forEach((row, i) => {
    // Receding: each row's distance-to-horizon shrinks over time, then wraps to the near end.
    const y = mod(i * GAP - offset, span);
    const nearFade = Math.min(1, (span - y) / 200); // fades in as it rolls in at the bottom
    const farFade = Math.min(1, y / 240); // fades out as it dissolves into the fog
    row.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    row.style.opacity = (nearFade * farFade).toFixed(3);
  });
});
