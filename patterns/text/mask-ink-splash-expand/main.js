/**
 * Ink splash expand. One splash-shaped SVG mask is shared by two layers: a cobalt stain
 * stamps onto the paper while satellite droplets fly outward, then the same mask on the
 * headline grows from a point until the serif type is fully uncovered. A slow drip loop
 * keeps the page alive after the reveal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_SIZE = '0.6% 0.6%'; // mask size before the splash begins
const STAIN_SIZE = '54% 54%'; // final mask size of the cobalt stain
const STAIN_OPACITY = 0.26; // how strongly the stain tints the paper
const HEAD_SIZE = '280% 280%'; // final mask size of the headline mask; must exceed the headline box
const STAIN_TIME = 0.55; // seconds for the stain to stamp in
const REVEAL_AT = 0.3; // timeline position where the headline mask starts growing
const REVEAL_TIME = 1.1; // seconds for the headline mask to expand fully
const DRIP_DELAY = 3.4; // seconds before the first drip falls
const DROPS = [
  { x: '10%', y: '16%', dx: -80, dy: -52 },
  { x: '86%', y: '12%', dx: 72, dy: -40 },
  { x: '92%', y: '62%', dx: 84, dy: 30 },
  { x: '16%', y: '70%', dx: -76, dy: 44 },
  { x: '48%', y: '6%', dx: 6, dy: -64 },
  { x: '70%', y: '88%', dx: 46, dy: 58 },
  { x: '30%', y: '92%', dx: -34, dy: 60 },
];
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stain = document.querySelector('[data-stain]');
const head = document.querySelector('[data-head]');
const drip = document.querySelector('[data-drip]');
const dropsHost = document.querySelector('[data-drops]');
const drops = DROPS.map((d) => {
  const el = document.createElement('div');
  el.className = 'drop';
  el.style.left = d.x;
  el.style.top = d.y;
  dropsHost.appendChild(el);
  return el;
});

if (reduced) {
  gsap.set(stain, { maskSize: STAIN_SIZE, webkitMaskSize: STAIN_SIZE, opacity: STAIN_OPACITY });
  gsap.set(head, { maskSize: HEAD_SIZE, webkitMaskSize: HEAD_SIZE });
  gsap.set('[data-kicker]', { opacity: 1, y: 0 });
  gsap.set('[data-sub]', { opacity: 1, y: 0 });
} else {
  const tl = gsap.timeline({ delay: 0.15 });

  // The stain stamps in fast, like ink hitting paper.
  tl.fromTo(
    stain,
    { maskSize: START_SIZE, webkitMaskSize: START_SIZE, opacity: 0 },
    { maskSize: STAIN_SIZE, webkitMaskSize: STAIN_SIZE, opacity: STAIN_OPACITY, duration: STAIN_TIME, ease: 'power3.out' },
    0
  );

  // Satellite droplets fly outward, then fade to a faint residue.
  drops.forEach((el, i) => {
    const d = DROPS[i];
    tl.fromTo(
      el,
      { opacity: 0, scale: 0.2, x: 0, y: 0 },
      { opacity: 0.45, scale: 1, x: d.dx, y: d.dy, duration: 0.55, ease: 'power3.out' },
      0.12 + i * 0.045
    ).to(el, { opacity: 0.14, duration: 1.6, ease: 'power1.inOut' }, 0.8 + i * 0.05);
  });

  // The same splash mask expands through the headline until the type is uncovered;
  // an in-out ease keeps the middle of the growth visible, like a splash breaking open.
  tl.fromTo(
    head,
    { maskSize: START_SIZE, webkitMaskSize: START_SIZE },
    { maskSize: HEAD_SIZE, webkitMaskSize: HEAD_SIZE, duration: REVEAL_TIME, ease: 'power2.inOut' },
    REVEAL_AT
  );

  tl.to('[data-kicker]', { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, 0.3).fromTo(
    '[data-sub]',
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0, duration: 1, ease: 'power2.out' },
    1.5
  );

  // A droplet gathers under the headline, stretches, falls, and fades — forever.
  gsap.set(drip, { scaleY: 0, transformOrigin: '50% 0%' });
  gsap
    .timeline({ repeat: -1, repeatDelay: 1.6, delay: DRIP_DELAY })
    .to(drip, { scaleY: 1, duration: 0.5, ease: 'power2.out' })
    .to(drip, { y: 130, opacity: 0, duration: 0.9, ease: 'power2.in' })
    .set(drip, { y: 0, opacity: 1, scaleY: 0 });
}
