/**
 * Morphing clip-path mask as a chapter wipe.
 *
 * Four full-bleed scenes are stacked; scenes two to four each clip themselves away until
 * their turn comes. A single scroll progress drives three handovers: the incoming scene
 * reveals through an expanding circle, then a hexagon, then a vertical slit — the mask
 * itself changes species from one chapter to the next. All geometry is computed in pixels
 * from the viewport so the shapes always seal the corners.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll range of the whole chapter run, in viewport heights
const MAXR_PAD = 1.02; // safety factor so the widest shape still seals the corners
const HEX_SIDES = 6; // facets on the second mask
// ---------------------------------------------------------------------------------------------

const clipped = gsap.utils.toArray('.scene').slice(1); // scenes 2..4 carry the masks
const nums = gsap.utils.toArray('[data-folio-num]');
const folioName = document.querySelector('[data-folio-name]');
const NAMES = ['Meridian', 'Drift', 'Orbit', 'Signal'];

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

let progress = 0;
let chapter = -1;

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let k = 0; k < HEX_SIDES; k++) {
    const a = (Math.PI / 180) * (60 * k - 90);
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)}px ${(cy + Math.sin(a) * r).toFixed(1)}px`);
  }
  return pts.join(', ');
}

function apply() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const circleR = Math.hypot(w, h) * 0.5 * MAXR_PAD;
  const hexR = Math.hypot(w / 2, h / 2) * MAXR_PAD;

  clipped.forEach((scene, i) => {
    const t = smooth(clamp01(progress * 3 - i));
    if (i === 0) {
      scene.style.clipPath = `circle(${(t * circleR).toFixed(1)}px at ${cx}px ${cy}px)`;
    } else if (i === 1) {
      scene.style.clipPath = `polygon(${hexPoints(cx, cy, t * hexR)})`;
    } else {
      const inset = (50 * (1 - t)).toFixed(2);
      scene.style.clipPath = `inset(0% ${inset}% 0% ${inset}%)`;
    }
  });

  const index = Math.min(3, Math.floor(progress * 4));
  if (index !== chapter) {
    chapter = index;
    nums.forEach((num, i) => num.classList.toggle('is-on', i === index));
    folioName.textContent = NAMES[index];
  }
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    apply();
  },
});

apply();
window.addEventListener('resize', apply);
