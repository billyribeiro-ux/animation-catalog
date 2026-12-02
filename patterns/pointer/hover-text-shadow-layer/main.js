/**
 * Hover text shadow layer: stacked shadow copies fan out behind the foreground headline on
 * hover and pivot like a directional cast shadow opposite the pointer's position.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_X = 11; // px base horizontal offset per shadow layer at center hover
const STEP_Y = 9; // px base vertical offset per shadow layer at center hover
const SWING_X = 34; // px extra horizontal cast per unit of pointer offset from center
const SWING_Y = 38; // px extra vertical cast per unit of pointer offset from center
const FACE_LIFT = 0.32; // fraction of the primary step the foreground text lifts opposite
const DURATION = 0.5; // seconds for layers to settle into their offset positions
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = [...document.querySelectorAll('.shadow-item')];

items.forEach((item) => {
  const face = item.querySelector('.sh-face');
  const layers = [
    item.querySelector('.sh-1'),
    item.querySelector('.sh-2'),
    item.querySelector('.sh-3'),
  ];

  function updateCast(event, duration) {
    const rect = item.getBoundingClientRect();
    const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
    const ny = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / Math.max(1, rect.height));
    const dx = 0.5 - nx;
    const dy = 0.5 - ny;
    const scale = reduced ? 0.35 : 1;

    const unitX = (STEP_X + dx * SWING_X) * scale;
    const unitY = (STEP_Y + dy * SWING_Y) * scale;

    gsap.to(face, {
      x: -unitX * FACE_LIFT,
      y: -unitY * FACE_LIFT,
      duration,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    layers.forEach((layer, index) => {
      const tier = index + 1;
      gsap.to(layer, {
        x: unitX * tier,
        y: unitY * tier,
        opacity: 1,
        duration: duration + index * 0.04,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    });
  }

  item.addEventListener('pointerenter', (event) => updateCast(event, DURATION));
  item.addEventListener('pointermove', (event) => updateCast(event, 0.34));
  item.addEventListener('pointerleave', () => {
    gsap.to(face, { x: 0, y: 0, duration: 0.42, ease: 'power3.out', overwrite: 'auto' });
    layers.forEach((layer, index) => {
      gsap.to(layer, {
        x: 0,
        y: 0,
        opacity: 0,
        duration: 0.36 + index * 0.03,
        ease: 'power2.inOut',
        overwrite: 'auto',
      });
    });
  });
});
