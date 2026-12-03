/**
 * Magnetic buttons with a radius falloff.
 *
 * One pointermove listener maps the pointer to every pill at once. Each pill computes its
 * distance to the pointer; inside RADIUS the pull is a smoothstep of that distance times
 * STRENGTH, outside it the pull is zero — so strength falls off with distance rather than
 * switching on and off. GSAP quickTo tweens carry each pill (and its label, which leads
 * slightly for depth) toward the pulled position, and everything relaxes home when the
 * pointer leaves the field.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 300; // px — the pull reaches zero at this distance
const STRENGTH = 0.5; // share of the pointer distance a pill travels at mid radius
const FOLLOW = 0.45; // seconds each pill takes to catch its pulled position
const LABEL_GAIN = 0.35; // extra share of the pull the label travels for depth
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');

const pills = [...field.querySelectorAll('.pill')].map((el) => {
  const label = el.querySelector('.lab');
  gsap.set(el, { xPercent: -50, yPercent: -50 });
  return {
    el,
    label,
    cx: 0,
    cy: 0,
    xTo: gsap.quickTo(el, 'x', { duration: FOLLOW, ease: 'power3.out' }),
    yTo: gsap.quickTo(el, 'y', { duration: FOLLOW, ease: 'power3.out' }),
    lxTo: gsap.quickTo(label, 'x', { duration: FOLLOW + 0.12, ease: 'power3.out' }),
    lyTo: gsap.quickTo(label, 'y', { duration: FOLLOW + 0.12, ease: 'power3.out' }),
  };
});

// Resting centres, corrected for however far a pill is currently displaced.
const measure = () => {
  pills.forEach((p) => {
    const r = p.el.getBoundingClientRect();
    p.cx = r.left + r.width / 2 - gsap.getProperty(p.el, 'x');
    p.cy = r.top + r.height / 2 - gsap.getProperty(p.el, 'y');
  });
};
measure();
window.addEventListener('resize', measure);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

const pull = (event) => {
  pills.forEach((p) => {
    const dx = event.clientX - p.cx;
    const dy = event.clientY - p.cy;
    const d = Math.hypot(dx, dy);
    const t = Math.max(0, 1 - d / RADIUS);
    const gate = t * t * (3 - 2 * t) * STRENGTH; // smoothstep falloff by distance
    p.xTo(dx * gate);
    p.yTo(dy * gate);
    p.lxTo(dx * gate * LABEL_GAIN);
    p.lyTo(dy * gate * LABEL_GAIN);
  });
};

const release = () => {
  pills.forEach((p) => {
    p.xTo(0);
    p.yTo(0);
    p.lxTo(0);
    p.lyTo(0);
  });
};

field.addEventListener('pointermove', pull);
field.addEventListener('pointerleave', release);
