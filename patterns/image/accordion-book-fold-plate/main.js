/**
 * Accordion book fold plate.
 *
 * Five leaves are nested in a single 3D hinge chain so every vertical crease stays mathematically
 * seamless at any fold angle. A scrubbed timeline folds the plate smoothly to peak accordion depth
 * at mid-scroll and flattens it back into a wide archival spread at the end.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FOLD_DEG = 60; // peak fold angle per vertical hinge
const TILT_X_DEG = 10; // pitch tilt at peak fold so top/bottom zigzag edges show clearly
const SHADE_STRENGTH = 1.0; // intensity of alternating shadow/highlight shading on leaves
const SCRUB = 0.8; // seconds the fold lags behind scroll
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const shadow = document.querySelector('[data-shadow]');
const hinges = [...document.querySelectorAll('[data-hinge]')];
const leaves = [...document.querySelectorAll('[data-leaf]')];
const creases = [...document.querySelectorAll('.crease')];
const angleEl = document.querySelector('[data-angle]');
const spanEl = document.querySelector('[data-span]');
const stateEl = document.querySelector('[data-state]');
const folioEl = document.querySelector('[data-folio]');
const captionEl = document.querySelector('[data-caption]');

const driver = { progress: 0 };

function applyFold(progress) {
  // Smooth bell curve peaking at progress = 0.5 and returning to 0 at both ends.
  const fold = Math.sin(progress * Math.PI);
  const easedFold = fold * fold * (3 - 2 * fold);
  const deg = MAX_FOLD_DEG * easedFold;
  const rad = (deg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  // Keep the folded book centered horizontally and in Z as its projected width contracts.
  const panelWidth = book.clientWidth * 0.2;
  const xOffset = 2.5 * panelWidth * (1 - cosA);
  const zOffset = -0.5 * panelWidth * sinA;
  const scale = 0.94 + progress * 0.08 - easedFold * 0.03;

  gsap.set(book, {
    scale,
    rotateX: TILT_X_DEG * easedFold,
    rotateY: -5 * Math.sin(progress * Math.PI * 2) * easedFold,
    z: zOffset,
  });

  // Nested hinge chain: alternating +deg, -2*deg, +2*deg, -2*deg, +2*deg keeps world angles +/-deg.
  gsap.set(hinges[0], { x: xOffset, rotateY: deg });
  gsap.set(hinges[1], { rotateY: -2 * deg });
  gsap.set(hinges[2], { rotateY: 2 * deg });
  gsap.set(hinges[3], { rotateY: -2 * deg });
  gsap.set(hinges[4], { rotateY: 2 * deg });

  const shade = (easedFold * SHADE_STRENGTH).toFixed(3);
  leaves.forEach((leaf) => leaf.style.setProperty('--shade', shade));
  creases.forEach((crease) => crease.style.setProperty('--crease', (easedFold * 0.85).toFixed(3)));

  gsap.set(shadow, {
    scaleX: 0.42 + 0.58 * cosA,
    scaleY: 0.85 + 0.65 * easedFold,
    opacity: 0.45 + 0.45 * easedFold,
  });

  angleEl.textContent = `${deg.toFixed(1).padStart(4, '0')}°`;
  spanEl.textContent = `${Math.round(cosA * 100)}%`;

  if (easedFold > 0.25) {
    stateEl.textContent = `FOLDED · ${deg.toFixed(1)}°`;
    folioEl.textContent = 'Folio II — Four Vertical Hinges';
    captionEl.textContent = 'Alternating leaves catch grazing light and valley shadow as the spine contracts.';
  } else if (progress > 0.7) {
    stateEl.textContent = 'ARCHIVAL FLAT · 00.0°';
    folioEl.textContent = 'Folio III — Full Panoramic Spread';
    captionEl.textContent = 'The creases relax back to a seamless landscape plate ready for full-bleed inspection.';
  } else {
    stateEl.textContent = 'UNBOUND · 00.0°';
    folioEl.textContent = 'Folio I — Open Spread';
    captionEl.textContent = 'Five linked leaves fold along four vertical creases in 3D perspective before settling flat again.';
  }
}

applyFold(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(driver, {
  progress: 1,
  onUpdate: () => applyFold(driver.progress),
});

window.addEventListener('resize', () => applyFold(driver.progress));
