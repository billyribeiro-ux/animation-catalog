/**
 * Proximity tidying.
 *
 * Seven cards are pinned crooked across a studio wall. Each card measures its distance to
 * the pointer through a smoothstep falloff and chases the straight pose — rotation to zero,
 * scatter offset closed, a slight lift in scale and shadow — then relaxes back to its
 * crooked rest when the hand wanders off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 300; // px of the straightening field
const CHASE = 6.5; // how fast a card chases its target pose (1/s)
const LIFT_SCALE = 0.05; // extra scale when fully straightened
const CARDS = [
  { fx: 0.27, fy: 0.54, rot: -7, dx: -14, dy: 10, img: '/assets/abstract-01.jpg', cap: 'harbour fog' },
  { fx: 0.46, fy: 0.22, rot: 5, dx: 18, dy: -8, img: '/assets/abstract-02.jpg', cap: 'rust study' },
  { fx: 0.66, fy: 0.3, rot: -4, dx: -10, dy: 12, img: '/assets/abstract-03.jpg', cap: 'chalk lines' },
  { fx: 0.86, fy: 0.22, rot: 8, dx: 12, dy: 6, img: '/assets/abstract-04.jpg', cap: 'dot fade' },
  { fx: 0.3, fy: 0.72, rot: 6, dx: 16, dy: -10, img: '/assets/abstract-05.jpg', cap: 'dune layers' },
  { fx: 0.52, fy: 0.6, rot: -9, dx: -18, dy: 8, img: '/assets/abstract-07.jpg', cap: 'green field' },
  { fx: 0.74, fy: 0.68, rot: 4, dx: 10, dy: -12, img: '/assets/abstract-08.jpg', cap: 'night mosaic' },
];
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const box = document.querySelector('[data-cards]');
const cards = CARDS.map((c) => {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML = `<figure><img src="${c.img}" alt="" /></figure><figcaption>${c.cap}</figcaption>`;
  box.appendChild(el);
  return { ...c, el, x: 0, y: 0, p: 0, lift: false };
});

let w = 1;
let h = 1;
function resize() {
  w = Math.max(1, wall.clientWidth);
  h = Math.max(1, wall.clientHeight);
  for (const c of cards) {
    c.x = c.fx * w;
    c.y = c.fy * h;
  }
}
new ResizeObserver(resize).observe(wall);
resize();

let px = 0;
let py = 0;
let pointerSeen = false;
window.addEventListener('pointermove', (event) => {
  pointerSeen = true;
  px = event.clientX;
  py = event.clientY;
});
if (!pointerSeen) {
  px = w / 2;
  py = h / 2;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const c of cards) {
    const d = Math.hypot(px - c.x, py - c.y);
    const fall = Math.max(0, 1 - d / REACH);
    const goal = fall * fall * (3 - 2 * fall);
    c.p += (goal - c.p) * Math.min(1, dt * CHASE);
    const inv = 1 - c.p;
    c.el.style.transform =
      `translate3d(${(c.x + c.dx * inv).toFixed(1)}px, ${(c.y + c.dy * inv).toFixed(1)}px, 0) ` +
      `translate(-50%, -50%) rotate(${(c.rot * inv).toFixed(2)}deg) scale(${(1 + c.p * LIFT_SCALE).toFixed(3)})`;
    const lift = c.p > 0.5;
    if (lift !== c.lift) {
      c.lift = lift;
      c.el.classList.toggle('lift', lift);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
