/**
 * Magnetic snap-to-grid cursor with hysteresis release.
 *
 * A custom reticle glides freely until the pointer enters SNAP_RADIUS of a grid node, then
 * smoothly morphs to lock around that node while nudging the node subtly toward the pointer.
 * Moving past RELEASE_RADIUS breaks the lock and returns the reticle to free tracking.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_RADIUS = 98; // px distance from a node center to engage snap lock
const RELEASE_RADIUS = 126; // px distance to release lock (hysteresis prevents edge jitter)
const FREE_SIZE = 30; // diameter of the free-floating reticle, px
const PAD = 10; // extra px frame around a locked node
const NODE_PULL = 0.12; // fraction of pointer offset applied magnetically to the locked node
const FOLLOW = 17; // smoothing rate for position and frame morphing
// ---------------------------------------------------------------------------------------------

const nodes = [...document.querySelectorAll('[data-node]')];
const reticle = document.querySelector('[data-reticle]');
const rawDot = document.querySelector('[data-raw]');
const tether = document.querySelector('[data-tether]');
const badge = document.querySelector('[data-badge]');
const coordsEl = document.querySelector('[data-coords]');

// Cache resting node geometry so magnetic translation does not skew distance measurements.
let boxes = [];
function measure() {
  boxes = nodes.map((el) => {
    gsap.set(el, { x: 0, y: 0 });
    const r = el.getBoundingClientRect();
    return { el, id: el.dataset.id, name: el.querySelector('.node-name').textContent, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
  });
}
measure();
window.addEventListener('resize', measure);

let px = 110;
let py = 120;
let rx = px;
let ry = py;
let rw = FREE_SIZE;
let rh = FREE_SIZE;
let locked = null;

function setLocked(next) {
  if (locked === next) return;
  if (locked) {
    locked.el.classList.remove('is-locked');
    gsap.to(locked.el, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
  }
  locked = next;
  if (locked) {
    locked.el.classList.add('is-locked');
    badge.classList.add('is-locked');
    badge.textContent = `Locked · ${locked.id} ${locked.name}`;
  } else {
    badge.classList.remove('is-locked');
    badge.textContent = 'Released · Free';
  }
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;

  let nearest = null;
  let best = Infinity;
  for (const box of boxes) {
    const d = Math.hypot(px - box.cx, py - box.cy);
    if (d < best) {
      best = d;
      nearest = box;
    }
  }

  if (locked) {
    const lockedDist = Math.hypot(px - locked.cx, py - locked.cy);
    if (nearest !== locked && best < SNAP_RADIUS * 0.85) {
      setLocked(nearest);
    } else if (lockedDist > RELEASE_RADIUS) {
      setLocked(null);
    }
  } else if (nearest && best <= SNAP_RADIUS) {
    setLocked(nearest);
  }

  coordsEl.textContent = locked
    ? `Tether ${Math.round(Math.hypot(px - locked.cx, py - locked.cy))}px · Node ${locked.id}`
    : `Free cursor · ${Math.round(px)} × ${Math.round(py)}`;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);

  let tx = px;
  let ty = py;
  let tw = FREE_SIZE;
  let th = FREE_SIZE;

  if (locked) {
    const ox = (px - locked.cx) * NODE_PULL;
    const oy = (py - locked.cy) * NODE_PULL;
    gsap.set(locked.el, { x: ox, y: oy });
    tx = locked.cx + ox;
    ty = locked.cy + oy;
    tw = locked.w + PAD;
    th = locked.h + PAD;

    tether.setAttribute('x1', `${px.toFixed(1)}`);
    tether.setAttribute('y1', `${py.toFixed(1)}`);
    tether.setAttribute('x2', `${tx.toFixed(1)}`);
    tether.setAttribute('y2', `${ty.toFixed(1)}`);
    tether.setAttribute('opacity', '0.75');
  } else {
    tether.setAttribute('opacity', '0');
  }

  rx += (tx - rx) * k;
  ry += (ty - ry) * k;
  rw += (tw - rw) * k;
  rh += (th - rh) * k;

  reticle.style.width = `${rw.toFixed(1)}px`;
  reticle.style.height = `${rh.toFixed(1)}px`;
  reticle.style.borderRadius = locked ? '13px' : '999px';
  reticle.style.transform = `translate3d(${(rx - rw / 2).toFixed(1)}px, ${(ry - rh / 2).toFixed(1)}px, 0)`;
  rawDot.style.transform = `translate3d(${(px - 4).toFixed(1)}px, ${(py - 4).toFixed(1)}px, 0)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
