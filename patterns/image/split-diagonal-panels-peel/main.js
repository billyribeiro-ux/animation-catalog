/**
 * Split diagonal panels peel: oblique matte panels hinged along a 26° axis fold and peel
 * sequentially in 3D space on scroll to expose the artwork underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_COUNT = 6; // number of diagonal strips covering the frame
const PEEL_ANGLE = -92; // degrees each panel rotates around its diagonal hinge
const PANEL_SPAN = 0.3; // fraction of the scroll timeline one panel takes to peel
const ART_SCALE = 1.09; // subtle zoom settle on the underlying photograph
const SCRUB = 0.8; // seconds the peel lags behind the scroll
// ---------------------------------------------------------------------------------------------

const plane = document.querySelector('[data-plane]');
const artwork = document.querySelector('[data-art]');
const countReadout = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

const leaves = [];
for (let index = 0; index < PANEL_COUNT; index++) {
  const slot = document.createElement('div');
  slot.className = 'panel-slot';
  const leaf = document.createElement('div');
  leaf.className = 'panel-leaf';
  const num = document.createElement('span');
  num.className = 'panel-num';
  num.textContent = String(index + 1).padStart(2, '0');
  leaf.appendChild(num);
  slot.appendChild(leaf);
  plane.appendChild(slot);
  leaves.push(leaf);
}

gsap.set(artwork, { scale: ART_SCALE });
gsap.set(leaves, { rotateY: 0, xPercent: 0, opacity: 1, '--sheen': 0 });
// Pre-lift the leading corner slightly so frame 0 hints at the glowing plate underneath.
gsap.set(leaves[0], { rotateY: -46, xPercent: -14, '--sheen': 0.65 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const cleared = Math.min(PANEL_COUNT, Math.floor(self.progress * PANEL_COUNT + 0.15));
      countReadout.textContent = `${String(cleared).padStart(2, '0')} / ${String(PANEL_COUNT).padStart(2, '0')}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(artwork, { scale: 1, duration: 1, ease: 'power1.out' }, 0);

const step = (0.9 - PANEL_SPAN) / Math.max(1, PANEL_COUNT - 1);
leaves.forEach((leaf, index) => {
  const start = index * step;
  const dur = index === 0 ? PANEL_SPAN * 0.8 : PANEL_SPAN;
  timeline.to(
    leaf,
    {
      rotateY: PEEL_ANGLE,
      xPercent: -28,
      '--sheen': 1,
      duration: dur,
      ease: 'power2.inOut',
    },
    start
  );
  timeline.to(
    leaf,
    {
      autoAlpha: 0,
      duration: dur * 0.25,
      ease: 'power1.in',
    },
    start + dur * 0.72
  );
});
