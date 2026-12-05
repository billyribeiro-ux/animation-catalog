/**
 * Gooey nav blobs. The menu's icon dots, a blob pinned to the pointer, a blob that lags
 * behind it, and a stretchy bridge between the pointer and the nearest dot all live in one
 * layer run through a blur + contrast SVG filter, so anything that comes close fuses into
 * a single gooey mass. Labels sit on a crisp layer above the filter and stay legible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAG = 8.5; // per-second lerp rate of the lagging blob
const BULGE_RANGE = 150; // px, dots swell to meet the pointer inside this radius
const BULGE = 0.55; // how much a dot swells when the pointer is on top of it
const BRIDGE_FADE = 70; // px of distance over which the bridge fades in
const WOBBLE = 0.05; // idle breathing amplitude of each dot
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const dots = [...document.querySelectorAll('[data-dot]')];
const items = [...document.querySelectorAll('[data-item]')];
const pblob = document.querySelector('[data-p]');
const lblob = document.querySelector('[data-lag]');
const bridge = document.querySelector('[data-bridge]');

let anchors = [];
function measure() {
  anchors = items.map((el) => {
    const x = el.offsetLeft + el.offsetWidth / 2;
    return { x, y: 22 };
  });
}
new ResizeObserver(measure).observe(nav);
measure();

let rect = nav.getBoundingClientRect();
window.addEventListener('resize', () => {
  rect = nav.getBoundingClientRect();
});

const pointer = { x: 0, y: 0, inside: false };
let insideK = 0; // eased 0..1 presence of the pointer
nav.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.inside = true;
});
nav.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

const lag = { ...anchors[Math.floor(anchors.length / 2)] };
let hotIndex = -1;

function nearest(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < anchors.length; i++) {
    const d = Math.hypot(anchors[i].x - x, anchors[i].y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: bestD };
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  const t = now / 1000;
  insideK += ((pointer.inside ? 1 : 0) - insideK) * Math.min(1, dt * 8);

  const near = nearest(pointer.x, pointer.y);
  const lagTarget = pointer.inside ? pointer : anchors[near.index];
  lag.x += (lagTarget.x - lag.x) * Math.min(1, LAG * dt);
  lag.y += (lagTarget.y - lag.y) * Math.min(1, LAG * dt);

  // Pointer blob: present only while the pointer is over the nav.
  pblob.style.opacity = insideK.toFixed(3);
  pblob.style.transform = `translate(${pointer.x}px, ${pointer.y}px) translate(-50%, -50%)`;
  lblob.style.opacity = (0.35 + 0.65 * insideK).toFixed(3);
  lblob.style.transform = `translate(${lag.x}px, ${lag.y}px) translate(-50%, -50%)`;

  // Bridge: a ligament from the nearest dot toward the pointer, fading in with stretch.
  const bx = anchors[near.index].x;
  const by = anchors[near.index].y;
  const dist = Math.hypot(pointer.x - bx, pointer.y - by);
  const show = insideK * Math.max(0, Math.min(1, (dist - 34) / BRIDGE_FADE));
  bridge.style.opacity = show.toFixed(3);
  if (show > 0.01) {
    const ang = Math.atan2(pointer.y - by, pointer.x - bx);
    bridge.style.width = `${dist}px`;
    bridge.style.transform = `translate(${bx}px, ${by}px) rotate(${ang}rad) translate(0, -15px)`;
  }

  // Dots: idle breathing plus a swell toward the pointer.
  let newHot = -1;
  dots.forEach((dot, i) => {
    const a = anchors[i];
    const d = Math.hypot(pointer.x - a.x, pointer.y - a.y);
    const p = pointer.inside ? Math.max(0, 1 - d / BULGE_RANGE) : 0;
    const s = 1 + WOBBLE * Math.sin(t * 2 + i * 1.7) + p * BULGE;
    dot.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
    if (pointer.inside && p > 0.45) newHot = i;
  });
  if (newHot !== hotIndex) {
    if (hotIndex >= 0) items[hotIndex].classList.remove('hot');
    if (newHot >= 0) items[newHot].classList.add('hot');
    hotIndex = newHot;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
