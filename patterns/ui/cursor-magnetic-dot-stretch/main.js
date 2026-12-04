/**
 * Magnetic cursor dot.
 *
 * A small dot trails the pointer with a soft lerp. Inside the snap radius of a nav item it
 * stretches along the line toward that item and its target leans toward the item center
 * (the magnetic pull); when it reaches the item it snaps into a pill behind the label.
 * Clicking anywhere leaves a ring ripple.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.18; // lerp factor of the dot toward its target
const SNAP_RADIUS = 120; // px at which the dot starts stretching toward a nav item
const SNAP_DISTANCE = 18; // px at which it lands on the item and becomes a pill
const PULL = 0.55; // how strongly the dot's target leans toward the item center
const MAX_STRETCH = 1.5; // extra lengthwise scale at full stretch
const RIPPLE_SECONDS = 0.55; // seconds of the click ripple
// ---------------------------------------------------------------------------------------------

const dot = document.querySelector('[data-cursor]');
const nav = document.querySelector('[data-nav]');
const links = [...nav.querySelectorAll('a')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  dot.style.display = 'none';
} else {
  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const pos = { x: pointer.x, y: pointer.y };
  const shape = { sx: 1, sy: 1, rot: 0, radius: 8 };
  let lit = null;

  window.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });

  const lerpAngle = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;

  function nearestLink() {
    let best = null;
    let bestD = Infinity;
    for (const link of links) {
      const r = link.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = Math.hypot(pointer.x - cx, pointer.y - cy);
      if (d < bestD) {
        bestD = d;
        best = { link, cx, cy, d, r };
      }
    }
    return bestD <= SNAP_RADIUS ? best : null;
  }

  const tick = () => {
    const near = nearestLink();
    let tx = pointer.x;
    let ty = pointer.y;
    let stretch = 0;
    let angle = 0;
    let snap = null;
    if (near) {
      const pullT = 1 - Math.min(1, near.d / SNAP_RADIUS);
      tx = pointer.x + (near.cx - pointer.x) * pullT * PULL;
      ty = pointer.y + (near.cy - pointer.y) * pullT * PULL;
      stretch = Math.min(1.4, near.d / 60) * pullT * MAX_STRETCH;
      angle = (Math.atan2(near.cy - pointer.y, near.cx - pointer.x) * 180) / Math.PI;
      if (near.d <= SNAP_DISTANCE) snap = near;
    }
    pos.x += (tx - pos.x) * FOLLOW;
    pos.y += (ty - pos.y) * FOLLOW;

    if (snap) {
      shape.sx += ((snap.r.width + 26) / 16 - shape.sx) * 0.22;
      shape.sy += ((snap.r.height + 6) / 16 - shape.sy) * 0.22;
      shape.rot += (0 - shape.rot) * 0.25;
      shape.radius += (9 - shape.radius) * 0.25;
      if (lit !== snap.link) {
        if (lit) lit.classList.remove('lit');
        lit = snap.link;
        lit.classList.add('lit');
      }
    } else {
      shape.sx += (1 + stretch - shape.sx) * 0.25;
      shape.sy += (1 - shape.sy) * 0.25;
      shape.rot = lerpAngle(shape.rot, angle, 0.3);
      shape.radius += (8 - shape.radius) * 0.25;
      if (lit) {
        lit.classList.remove('lit');
        lit = null;
      }
    }
    gsap.set(dot, {
      x: pos.x - 8,
      y: pos.y - 8,
      scaleX: shape.sx,
      scaleY: shape.sy,
      rotation: shape.rot,
      borderRadius: `${shape.radius.toFixed(1)}px`,
    });
  };
  gsap.ticker.add(tick);

  window.addEventListener('pointerdown', (event) => {
    const ripple = document.createElement('div');
    ripple.className = 'ripple';
    ripple.style.left = `${event.clientX}px`;
    ripple.style.top = `${event.clientY}px`;
    document.body.appendChild(ripple);
    gsap.fromTo(
      ripple,
      { scale: 0.35, opacity: 0.85 },
      { scale: 1.7, opacity: 0, duration: RIPPLE_SECONDS, ease: 'power2.out', onComplete: () => ripple.remove() }
    );
  });
}
