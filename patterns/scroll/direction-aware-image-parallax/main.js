/**
 * Direction-aware parallax. Each plate's target offset is the classic parallax mapping of
 * its position in the viewport, but the rendered offset chases that target through an
 * under-damped spring instead of a direct set: scrolling down pushes the image one way,
 * reversing the scroll swings it back through with visible easing and a slight overshoot
 * before it settles. The corner meter reads the offset of the plate nearest the centre.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 118; // px of drift across a full viewport of travel
const STIFF = 34; // spring stiffness pulling the plate toward its target
const DAMP = 8.5; // spring damping; below critical gives the reversal its overshoot
// ---------------------------------------------------------------------------------------------

const driftOut = document.querySelector('[data-drift]');
const plates = [...document.querySelectorAll('[data-plate]')].map((el) => ({
  el,
  img: el.querySelector('img'),
  top: 0,
  h: 0,
  target: 0,
  pos: 0,
  vel: 0,
}));

function measure() {
  for (const p of plates) {
    const rect = p.el.getBoundingClientRect();
    p.top = rect.top + window.scrollY;
    p.h = rect.height;
  }
}
measure();
window.addEventListener('resize', measure);
window.addEventListener('load', measure);

let lastT = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  const vh = window.innerHeight;
  const y = window.scrollY;
  let nearest = null;
  let bestDist = Infinity;

  for (const p of plates) {
    const center = p.top + p.h / 2 - y;
    const travel = Math.max(-1, Math.min(1, (vh / 2 - center) / (vh * 0.9)));
    p.target = -travel * RANGE;
    const acc = (p.target - p.pos) * STIFF - p.vel * DAMP;
    p.vel += acc * dt;
    p.pos += p.vel * dt;
    p.img.style.transform = `translate3d(0, ${p.pos.toFixed(2)}px, 0)`;
    const dist = Math.abs(center - vh / 2);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = p;
    }
  }

  if (nearest) {
    const value = Math.round(nearest.pos);
    driftOut.textContent = `${value >= 0 ? '+' : '-'}${String(Math.abs(value)).padStart(3, '0')}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
