/**
 * Parallax panorama with wrap-around.
 *
 * Three ridge layers tile seamlessly on repeat-x. The pointer's horizontal position pans the
 * whole landscape; each layer moves at its own speed, and because every ridge path is periodic
 * over its tile width the panorama wraps forever with no visible seam. The pointer's vertical
 * position lifts the layers apart slightly, which sells the depth.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RANGE_X = 460; // px the far layer would travel at full pointer deflection
const RANGE_Y = 26; // px of vertical parallax at full deflection
const TAU = 0.28; // seconds; the panorama reaches 95% of the pointer in ~3x this
const LAYER_SPEEDS = [0.16, 0.42, 1]; // pan speed of far / mid / near, relative to RANGE_X
const TILE_W = 1600; // px width of one seamless ridge tile
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const sun = document.querySelector('[data-sun]');
const ridges = [...document.querySelectorAll('[data-ridge]')];
const lonEl = document.querySelector('[data-lon]');
const driftEl = document.querySelector('[data-drift]');

// One ridge silhouette: a periodic sum of sines, so the tile joins itself at both edges.
function ridgeTile(color, height, ridges) {
  const step = 32;
  const wave = (x) =>
    ridges.reduce(
      (sum, [k, amp, phase]) => sum + amp * Math.sin((2 * Math.PI * k * x) / TILE_W + phase),
      0
    );
  let path = `M0 ${(height / 2 + wave(0)).toFixed(1)}`;
  for (let x = step; x <= TILE_W; x += step) {
    path += ` L${x} ${(height / 2 + wave(x)).toFixed(1)}`;
  }
  path += ` L${TILE_W} ${height} L0 ${height} Z`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_W}" height="${height}">` +
    `<path d="${path}" fill="${color}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const TILES = [
  ridgeTile('#4a3b63', 320, [[1, 52, 0.4], [3, 22, 2.1], [5, 10, 4.4]]),
  ridgeTile('#2c2340', 300, [[1, 46, 2.9], [2, 26, 0.8], [6, 9, 1.7]]),
  ridgeTile('#14101c', 280, [[2, 40, 1.2], [5, 16, 3.6], [9, 6, 0.5]]),
];
ridges.forEach((ridge, index) => {
  ridge.style.backgroundImage = TILES[index];
});

const target = { x: 0, y: 0 };
const current = { x: 0, y: 0 };
let last = performance.now();

window.addEventListener('pointermove', (event) => {
  target.x = (event.clientX / window.innerWidth - 0.5) * 2;
  target.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt / TAU);
  current.x += (target.x - current.x) * ease;
  current.y += (target.y - current.y) * ease;

  ridges.forEach((ridge, index) => {
    const speed = LAYER_SPEEDS[index];
    ridge.style.backgroundPositionX = `${(-current.x * RANGE_X * speed).toFixed(1)}px`;
    ridge.style.transform = `translateY(${(-current.y * RANGE_Y * speed).toFixed(1)}px)`;
  });
  sun.style.transform = `translateX(${(-current.x * 60).toFixed(1)}px) translateY(${(
    -current.y * 14
  ).toFixed(1)}px)`;

  const longitude = ((current.x * 240) % 360 + 360) % 360;
  lonEl.textContent = `${current.x >= 0 ? 'E' : 'W'} ${longitude.toFixed(1).padStart(5, '0')}°`;
  driftEl.textContent = Math.hypot(current.x, current.y).toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
