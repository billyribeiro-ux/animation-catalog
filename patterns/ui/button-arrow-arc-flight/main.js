/**
 * Dashed arc + arrow flight button.
 *
 * Hover draws a dashed arc that lofts from beside the label up over the pill and down to
 * the right edge; the arrow flies along the path with a strong ease-out and settles there.
 * While hovered the dashes march forward and the arrow bobs gently; leaving flies the
 * arrow back along the same arc.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 0.95; // seconds out to the button edge
const RETURN_FLIGHT = 0.7; // seconds back to the label
const ARC_CONTROL_Y = -44; // px the arc lofts above the button
const DASH_MARCH = 22; // px per second the dashes crawl while hovered
const BOB = 3.5; // px of idle bob once the arrow has landed
const BOB_SPEED = 2.4; // radians per second of the bob
const LABEL_SHIFT = -6; // px the label eases left while hovered
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-btn]');
const path = document.querySelector('[data-arcpath]');
const arrow = document.querySelector('[data-arrow]');
const label = document.querySelector('[data-btn-label]');

const proxy = { t: 0 };
let pathLen = 0;
let dashOffset = 0;
let prevTime = 0;

function place() {
  if (!pathLen) return;
  const l = proxy.t * pathLen;
  const p = path.getPointAtLength(l);
  const ahead = path.getPointAtLength(Math.min(pathLen, l + 1));
  const deg = (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI;
  const bob = proxy.t > 0.995 ? Math.sin((performance.now() / 1000) * BOB_SPEED) * BOB : 0;
  arrow.setAttribute(
    'transform',
    `translate(${p.x.toFixed(2)} ${(p.y + bob).toFixed(2)}) rotate(${deg.toFixed(2)})`
  );
}

function build() {
  const rect = btn.getBoundingClientRect();
  const lr = label.getBoundingClientRect();
  const restX = lr.right - rect.left + 16;
  const restY = rect.height / 2;
  const endX = rect.width - 26;
  const endY = rect.height / 2 + 4;
  const midX = (restX + endX) / 2;
  path.setAttribute(
    'd',
    `M ${restX} ${restY} L ${restX + 12} ${restY} Q ${midX} ${ARC_CONTROL_Y} ${endX} ${endY}`
  );
  pathLen = path.getTotalLength();
  place();
}

build();
window.addEventListener('resize', build);
document.fonts.ready.then(build);

const march = (time) => {
  const dt = Math.max(0, time - prevTime);
  prevTime = time;
  dashOffset -= DASH_MARCH * dt;
  path.style.strokeDashoffset = dashOffset.toFixed(2);
  place();
};

btn.addEventListener('pointerenter', () => {
  prevTime = 0;
  gsap.to(path, { opacity: 0.9, duration: 0.25 });
  gsap.to(label, { x: LABEL_SHIFT, duration: 0.45, ease: 'power2.out' });
  gsap.to(proxy, { t: 1, duration: FLIGHT, ease: 'power2.out', overwrite: true, onUpdate: place });
  gsap.ticker.add(march);
});

btn.addEventListener('pointerleave', () => {
  gsap.to(path, { opacity: 0, duration: 0.35 });
  gsap.to(label, { x: 0, duration: 0.45, ease: 'power2.out' });
  gsap.to(proxy, { t: 0, duration: RETURN_FLIGHT, ease: 'power3.in', overwrite: true, onUpdate: place });
  gsap.ticker.remove(march);
});
