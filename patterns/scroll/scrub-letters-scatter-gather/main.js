/**
 * Scrubbed letter scatter & gather.
 *
 * A display headline is split into individual characters after fonts load. Each character gets a
 * deterministic seeded scatter vector (radial offset, rotation and scale) driven by a single
 * scrubbed ScrollTrigger timeline: scrolling away disperses the glyphs toward the outer frame
 * while revealing a central editorial passage; scrolling back gathers them cleanly into place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the scatter lags behind scroll
const SPREAD_X = 0.44; // max horizontal scatter as a fraction of viewport width
const SPREAD_Y = 0.42; // max vertical scatter as a fraction of viewport height
const MAX_ROTATE = 68; // max character rotation in degrees
const MIN_SCALE = 0.52; // smallest character scale when dispersed
const SEED = 419; // deterministic seed so the scatter silhouette stays balanced
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('[data-scatter]');
const intro = document.querySelector('[data-intro]');
const manifesto = document.querySelector('[data-manifesto]');
const stateLabel = document.querySelector('[data-state]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

// Deterministic PRNG for reproducible scatter vectors across reloads and resizes.
function mulberry32(a) {
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

document.fonts.ready.then(() => {
  const split = SplitText.create(title, { type: 'chars', charsClass: 'char' });
  const rand = mulberry32(SEED);

  // Assign each glyph an outward radial vector from the headline center so letters never collide mid-flight.
  const box = title.getBoundingClientRect();
  const centerX = box.left + box.width * 0.5;
  const centerY = box.top + box.height * 0.5;
  const vectors = split.chars.map((char) => {
    const r = char.getBoundingClientRect();
    const dx = r.left + r.width * 0.5 - centerX;
    const dy = r.top + r.height * 0.5 - centerY;
    const baseAngle = Math.atan2(dy * 1.4, dx) + (rand() - 0.5) * 0.36;
    const radius = 0.72 + rand() * 0.36;
    return {
      x: Math.cos(baseAngle) * radius * SPREAD_X,
      y: Math.sin(baseAngle) * radius * SPREAD_Y,
      rot: (rand() - 0.5) * 2 * MAX_ROTATE,
      scale: MIN_SCALE + rand() * (1 - MIN_SCALE),
      alpha: 0.32 + rand() * 0.36,
      delay: rand() * 0.14,
    };
  });

  // Set starting states outside the scrubbed timeline so scroll 0 is always crisp.
  gsap.set(split.chars, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 });
  gsap.set(intro, { autoAlpha: 1, y: 0 });
  gsap.set(manifesto, { autoAlpha: 0, y: 26, scale: 0.96 });

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate(self) {
        const pct = Math.round(self.progress * 100);
        readout.textContent = `${String(pct).padStart(3, '0')}%`;
        gsap.set(fill, { scaleX: self.progress });
        if (self.progress < 0.2) {
          stateLabel.textContent = '01 · Cohesive Lockup';
        } else if (self.progress < 0.78) {
          stateLabel.textContent = '02 · Kinetic Dispersion';
        } else {
          stateLabel.textContent = '03 · Outer Field — Scroll Up to Gather';
        }
      },
    },
  });

  // Anchor total duration at 1.0 across the full scroll range.
  tl.to(intro, { autoAlpha: 0, y: -24, duration: 0.28, ease: 'power1.in' }, 0);

  split.chars.forEach((char, index) => {
    const v = vectors[index];
    tl.to(
      char,
      {
        x: () => v.x * window.innerWidth,
        y: () => v.y * window.innerHeight,
        rotation: v.rot,
        scale: v.scale,
        opacity: v.alpha,
        duration: 1 - v.delay,
        ease: 'power2.inOut',
      },
      v.delay
    );
  });

  tl.to(manifesto, { autoAlpha: 1, y: 0, scale: 1, duration: 0.36, ease: 'power2.out' }, 0.64);
});
